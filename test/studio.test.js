import test from 'node:test'
import assert from 'node:assert/strict'
import {
  heldId,
  initState,
  products,
  ready,
  stats,
  todaysOrders,
  videoStats,
} from '../src/model.js'
import { prospects } from '../src/prospects.js'
import { declutter, position, trail } from '../src/studio/liveswarm.js'
import {
  chapterAt,
  chapters,
  clamp,
  clockText,
  duration,
  marks,
  matchTime,
  progress,
  rateAt,
  reviewAt,
  scoutTime,
  story,
} from '../src/studio/story.js'

test('seeking in either direction switches chapters at the exact cut', () => {
  assert.equal(duration, 54)
  assert.deepEqual(
    chapters.map((c) => c.start),
    [0, 7.5, 15, 29, 42],
  )
  assert.equal(clockText(clamp(60, 0, duration)), '0:54')
  assert.equal(clockText(7.99), '0:07')
  assert.equal(clockText(clamp(-5, 0, duration)), '0:00')
  assert.equal(chapterAt(duration), 4)
  for (let i = chapters.length - 1; i >= 0; i--) {
    const cut = chapters[i].start
    assert.equal(chapterAt(cut), i)
    assert.equal(chapterAt(cut - 0.001), Math.max(i - 1, 0))
  }
})

test('event marks stay in range and each scout finishes typing before review', () => {
  assert.deepEqual(
    marks.events,
    [...new Set(marks.events)].sort((a, b) => a - b),
  )
  assert.ok(marks.events.includes(rateAt))
  assert.ok([...marks.events, ...marks.clicks].every((t) => t >= 0 && t < duration))
  assert.deepEqual(marks.clicks.map(chapterAt), [0, 1, 1, 1, 1, 2, 3])
  assert.ok(marks.clicks.includes(reviewAt) && marks.clicks.includes(rateAt))
  assert.equal(story.profiles.length, 4)
  assert.deepEqual(
    marks.types.map(([code]) => code),
    prospects.map((p) => p.code),
  )
  for (const [i, person] of prospects.entries()) {
    const profile = story.profiles[i]
    const [code, start, end] = marks.types[i]
    assert.equal(profile.code, code)
    assert.equal(profile.draft, person.draft)
    assert.equal(profile.productName, products[person.product].name)
    assert.ok(profile.draft.includes(profile.productName))
    assert.ok(scoutTime(i) < matchTime(i) && marks.clicks.includes(matchTime(i)))
    assert.equal(chapterAt(start), 2)
    assert.ok(Math.abs((end - start) * 24 - person.draft.length) < 1e-9)
    assert.equal(progress(reviewAt, start, end), 1)
    assert.equal(progress(matchTime(i), start, end), 0)
  }
})

test('the curved cursor lands on waypoints and a reverse seek restores its trail', () => {
  const track = [
    [1, 0, 0],
    [3, 100, 0],
    [4, 100, 100],
  ]
  assert.deepEqual(position(track, 0), { x: 0, y: 0 })
  assert.deepEqual(position(track, 2), { x: 50, y: 10 })
  assert.deepEqual(position(track, 2, -1), { x: 50, y: -10 })
  assert.deepEqual(position(track, 3), { x: 100, y: 0 })
  const moving = trail(track, 3.5)
  assert.ok(moving.length > 1)
  assert.equal(moving.at(-1).x2, 90)
  assert.equal(moving.at(-1).y2, 50)
  assert.deepEqual(position(track, 5), { x: 100, y: 100 })
  assert.deepEqual(trail(track, 5), [])
  assert.deepEqual(trail(track, 3.5), moving)
})

test('four overlapping cursor labels near the lower right stay separate and on screen', () => {
  const agents = Array.from({ length: 4 }, () => ({ x: 1910, y: 1070, width: 180 }))
  const offsets = declutter(agents)
  assert.equal(offsets.length, agents.length)
  for (const [i, { x, y }] of offsets.entries()) {
    const agent = agents[i]
    assert.ok(agent.x + x >= 0 && agent.x + x + agent.width <= 1920)
    assert.ok(agent.y + y >= 0 && agent.y + y + 44 <= 1080)
    for (const prev of offsets.slice(0, i)) assert.ok(Math.abs(y - prev.y) >= 44)
  }
})

test('portrait replays keep four cursor labels inside the smaller width', () => {
  const agents = Array.from({ length: 4 }, () => ({ x: 1073, y: 1912, width: 164 }))
  const offsets = declutter(agents, 1080, 1920)
  for (const [index, offset] of offsets.entries()) {
    const { x, y, width } = agents[index]
    assert.ok(x + offset.x >= 0 && x + offset.x + width <= 1080)
    assert.ok(y + offset.y >= 0 && y + offset.y + 44 <= 1920)
    for (const prev of offsets.slice(0, index)) assert.ok(Math.abs(offset.y - prev.y) >= 44)
  }
})

test('opening figures and shipping savings match the sample receipts and quotes', () => {
  assert.deepEqual(
    story.winner,
    videoStats.find((v) => v.name === 'Maya Brooks'),
  )
  assert.equal(story.winner.orders, 48)
  assert.equal(story.winner.gmv, 3792)
  assert.ok(chapters[0].title.includes('48 orders'))
  assert.ok(chapters[0].description.includes('$3,792'))
  assert.equal(story.order.id, heldId)
  assert.ok(story.rows.some((o) => o.id === heldId))
  assert.equal(story.order.cost, story.original.quote)
  assert.equal(story.saving, '$50.46')
  assert.equal(story.best.days - story.original.days, 1)
  assert.ok(chapters[3].title.includes(story.saving))
})

test('replay dispatch uses the approved ledger while a fresh workspace stays on hold', () => {
  const workspace = initState()
  const released = todaysOrders({ ...workspace, rate: story.best.index })
  assert.deepEqual(story.end, stats(released))
  assert.equal(story.plan.count, 29)
  assert.equal(story.plan.trips.length, 2)
  const loaded = story.plan.trips.flatMap((t) => t.packages)
  assert.deepEqual(
    loaded.map((p) => p.id).sort(),
    released
      .filter(ready)
      .map((o) => o.id)
      .sort(),
  )
  const carton = story.plan.trips[1].packages.find((p) => p.id === heldId)
  assert.equal(carton.carrier, story.best.carrier)
  assert.deepEqual(carton.dims, story.box.ext)
  assert.equal(carton.units, story.order.qty)
  const held = todaysOrders(workspace)
  assert.equal(held.find((o) => o.id === heldId).stage, 'On hold')
  assert.deepEqual(story.start, stats(held))
  workspace.packed[heldId] = true
  assert.equal(carton.packed, false)
  assert.equal(story.order.stage, 'On hold')
})
