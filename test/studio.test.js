import test from 'node:test'
import assert from 'node:assert/strict'
import { products, round, videoStats } from '../src/model.js'
import { prospects } from '../src/prospects.js'
import { agents, duration, laneAt, lanes, statusLine } from '../src/creator/outreach.js'
import { declutter, position, trail } from '../src/studio/liveswarm.js'

test('Creator Scout clicks target the matching profile, fit, draft and review control', () => {
  assert.equal(agents.length, 4)
  assert.equal(agents.length, prospects.length)
  for (const [index, person] of prospects.entries()) {
    const { profile, match, write, ready } = lanes[index]
    const { start, end, clicks, track } = agents[index]
    assert.ok(start < profile && profile < match && match < write && write < ready)
    assert.ok(ready < end && end <= duration)
    assert.equal(track[0][0], start)
    assert.equal(track.at(-1)[0], end)
    assert.ok(track.every(([t], i) => !i || track[i - 1][0] < t))
    const targets = clicks.map((t) => track.findLast(([at]) => at <= t)[1])
    assert.deepEqual(
      targets,
      ['portrait', 'fit', 'copy', 'outcome'].map(
        (part) => '.scout-' + person.code + ' .scout-' + part,
      ),
    )
    assert.ok(person.draft.includes(products[person.product].name))
    const frame = (t) => laneAt(person, t, false, false, true)
    assert.equal(frame(match).fraction, 0)
    assert.equal(frame(write).phase, 'pitch')
    assert.equal(frame(ready).fraction, 1)
    assert.equal(frame(ready).complete, false)
    assert.equal(frame(clicks.at(-1)).outcome, 'Ready for review')
  }
})

test('rerunning Creator Scout respects edits and approvals and keeps every draft unsent', () => {
  const person = prospects[0]
  const { write } = lanes[0]
  assert.equal(laneAt(person, write, true, false, true).outcome, 'Checking draft')
  assert.equal(laneAt(person, duration, true, false, true).outcome, 'Edit kept')
  assert.equal(laneAt(person, duration, true, false, false).outcome, 'Empty draft')
  assert.equal(laneAt(person, duration, true, true, true).outcome, 'Approved')
  assert.equal(statusLine({ active: true, paused: true }, false, 4, 0), 'Liveswarm paused')
  assert.equal(statusLine({ active: false }, true, 4, 4), '4 unsent drafts · All approved')
})

test('Maya qualifies for the suggested incentive on seven days of receipts', () => {
  const maya = videoStats.find((v) => v.name === 'Maya Brooks')
  assert.equal(maya.orders, 48)
  assert.equal(maya.gmv, 3792)
  assert.equal(maya.conversion, 0.08)
  assert.ok(maya.qualifies)
  assert.equal(round(maya.gmv * 0.03), 113.76)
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

test('inline cursor labels fit a narrow comparison panel', () => {
  const agents = Array.from({ length: 4 }, () => ({ x: 349, y: 483, width: 164 }))
  const offsets = declutter(agents, 360, 490)
  for (const [index, offset] of offsets.entries()) {
    const { x, y, width } = agents[index]
    assert.ok(x + offset.x >= 0 && x + offset.x + width <= 360)
    assert.ok(y + offset.y >= 0 && y + offset.y + 44 <= 490)
    for (const prev of offsets.slice(0, index)) assert.ok(Math.abs(offset.y - prev.y) >= 44)
  }
})
