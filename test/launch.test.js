import test from 'node:test'
import assert from 'node:assert/strict'
import { heldId, products, sum } from '../src/model.js'
import {
  difference,
  editRestock,
  filterOrders,
  initialLaunch,
  launchOrders,
  launchSummary,
  long,
  manifest,
  resizeBatch,
  shippingPlan,
  stacked,
} from '../src/launch/launch.js'

test('launch ledger reconciles sales, FBA exclusions and merchant estimates', () => {
  const d = launchSummary(initialLaunch())
  assert.equal(d.total, 10000)
  assert.equal(new Set(launchOrders.map((o) => o.id)).size, d.total)
  assert.deepEqual(d.counts, { Amazon: 5000, Walmart: 1000, TikTok: 4000 })
  for (const [channel, count] of Object.entries(d.counts)) {
    assert.equal(filterOrders({ channel }, d).length, count)
  }
  const fba = filterOrders({ method: 'FBA' }, d)
  assert.equal(fba.length, 2000)
  assert.ok(
    fba.every((o) => o.channel === 'Amazon' && !o.localIndex && shippingPlan(o, d) === null),
  )
  assert.equal(filterOrders({ method: 'Merchant' }, d).length, 8000)
  assert.equal(filterOrders({ method: 'Carrier pickup' }, d).length, 7971)
  assert.equal(filterOrders({ scope: 'Batch' }, d).length, 3000)
  assert.equal(
    sum(launchOrders, (o) => products[0].price * o.qty),
    d.gross,
  )
  assert.equal(d.gross, 1027000)
  assert.equal(d.baseline, 170625.05)
  assert.equal(d.revised, 139965.05)
  assert.equal(d.savings, 30660)
  assert.equal(long.total, 33.17)
  assert.equal(stacked.total, 22.95)
  assert.equal(difference, 10.22)
  assert.equal(
    sum(launchOrders, (o) => shippingPlan(o, d)?.total ?? 0),
    d.spend,
  )
  assert.equal(
    sum(launchOrders, (o) => shippingPlan(o, d, true)?.total ?? 0),
    d.revised,
  )
})

test('the search, filters, and manifest refer to the same orders and physical boxes', () => {
  const d = launchSummary(initialLaunch())
  const { trips, unplaced } = manifest(d)
  assert.deepEqual(unplaced, [])
  assert.deepEqual(
    trips.map((t) => t.packages.length),
    [17, 12],
  )
  assert.deepEqual(
    trips.map((t) => t.stops),
    [['UPS', 'FedEx'], ['USPS']],
  )
  const local = filterOrders({ method: 'Local drop-off' }, d)
  assert.equal(local.length, 29)
  assert.deepEqual(new Set(trips.flatMap((t) => t.packages.map((p) => p.order))), new Set(local))
  const held = filterOrders({ query: '#10482 TC-Olive', channel: 'Amazon', scope: '2' }, d)
  assert.equal(held.length, 1)
  const parcel = trips[0].packages.find((p) => p.id === heldId)
  assert.equal(held[0], parcel.order)
  assert.deepEqual(parcel.dims, [15.5, 12.5, 20.75])
  assert.equal(parcel.weight, 7.73)
  assert.equal(filterOrders({ query: 'fedex' }, d).length, 5)
  assert.equal(filterOrders({ query: heldId, method: 'FBA' }, d).length, 0)
})

test('only selected pairs switch, and resizing never revives an old approval', () => {
  const day = initialLaunch()
  const approved = { ...day, approvedPairs: day.pairs, approvedCart: day.cart.join(':') }
  assert.equal(launchSummary(day).pending, 3)
  assert.equal(launchSummary(approved).pending, 1)
  assert.equal(launchSummary(approved, 'declined').pending, 0)
  for (const invalid of [-1, 0, NaN, 1.7, 3001, '500']) {
    assert.equal(resizeBatch(approved, invalid), approved)
  }
  for (const n of [1, 11, 12, 777, 2999]) {
    const resized = resizeBatch(approved, n)
    const draft = launchSummary(resized)
    assert.equal(draft.pending, 2)
    assert.equal(draft.poApproved, true)
    assert.equal(draft.approved, false)
    assert.equal(draft.spend, draft.baseline)
    assert.equal(launchSummary(resizeBatch(resized, 3000)).approved, false)
    const d = launchSummary({ ...resized, approvedPairs: n })
    assert.equal(filterOrders({ scope: 'Batch' }, d).length, n)
    assert.equal(launchOrders.filter((o) => shippingPlan(o, d) === stacked).length, n)
    assert.equal(
      sum(launchOrders, (o) => shippingPlan(o, d)?.total ?? 0),
      d.spend,
    )
    const { trips, unplaced } = manifest(d)
    assert.deepEqual(unplaced, [])
    const boxes = trips.flatMap((t) => t.packages)
    assert.equal(boxes.length, 29)
    for (const p of boxes) assert.deepEqual(p.dims, shippingPlan(p.order, d).cartons[0].ext)
  }
})

test('restock is priced by case and cannot reuse approval after any edit', () => {
  const day = initialLaunch()
  const approved = { ...day, approvedPairs: day.pairs, approvedCart: day.cart.join(':') }
  const full = launchSummary(approved, 'approved')
  assert.equal(full.po.total, 541.36)
  assert.deepEqual(
    full.po.lines.map((l) => l.qty),
    [3, 72],
  )
  assert.equal(full.pending, 0)
  const changed = editRestock(approved, 'S-2789', 1)
  const next = launchSummary(changed, 'approved')
  assert.equal(next.po.lines[1].qty, 36)
  assert.equal(next.po.lines[1].each, 6.6)
  assert.equal(next.approved, true)
  assert.equal(next.poApproved, false)
  assert.equal(next.pending, 1)
  assert.equal(launchSummary(editRestock(changed, 'S-2789', 2)).poApproved, false)
  const empty = launchSummary(editRestock(editRestock(changed, 'S-2789', 0), 'S-8511', 0))
  assert.equal(empty.po.total, 0)
  assert.equal(empty.poApproved, false)
  assert.equal(empty.pending, 1)
  assert.deepEqual(day, initialLaunch())
})
