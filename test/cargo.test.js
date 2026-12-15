import test from 'node:test'
import assert from 'node:assert/strict'
import { packTrips } from '../src/cargo.js'
import {
  best,
  heldBox,
  heldId,
  initState,
  planFor,
  sampleRates,
  todaysOrders,
} from '../src/model.js'

const ids = (items) => items.map((p) => p.id).sort()

test('only approval puts #10482 on the selected carrier’s trip with its reserved box', () => {
  const state = initState()
  const featured = (p) => p.id === heldId
  assert.ok(!planFor(todaysOrders(state), state).packages.some(featured))
  for (const rate of sampleRates) {
    const approved = { ...state, rate: rate.index }
    const orders = todaysOrders(approved)
    const order = orders.find(featured)
    assert.equal(order.cost, rate.quote)
    assert.equal(order.service, rate.service)
    const { trips } = planFor(orders, approved)
    const loaded = trips.flatMap((t) => t.packages).filter(featured)
    assert.equal(loaded.length, 1)
    assert.equal(loaded[0].carrier, rate.carrier)
    assert.equal(loaded[0].weight, 7.73)
    assert.equal(loaded[0].units, 2)
    assert.deepEqual(loaded[0].dims, heldBox.ext)
    assert.deepEqual(loaded[0].dims, [15.5, 12.5, 20.75])
    const trip = trips.find((t) => t.packages.some(featured))
    assert.equal(trip.route.find((stop) => stop.packages.some(featured)).key, rate.carrier)
    if (rate.index === best.index) assert.equal(trip, trips[1])
  }
})

test('a rotated exact fit ships while oversized, overweight and invalid cargo stay behind', () => {
  const bay = { length: 10, width: 6, height: 4, payload: 8 }
  const fit = { id: 'fit', carrier: 'UPS', dims: [4, 10, 6], weight: 8 }
  const rejected = [
    { ...fit, id: 'long', dims: [11, 1, 1] },
    { ...fit, id: 'heavy', weight: 9 },
    { ...fit, id: 'invalid', dims: [0, 1, 1] },
  ]
  const { trips, unplaced } = packTrips([fit, ...rejected], bay)
  assert.deepEqual(unplaced, rejected)
  assert.equal(trips.length, 1)
  assert.deepEqual(ids(trips[0].packages), ['fit'])
  assert.equal(trips[0].utilization, 1)
})

test('every ready order travels exactly once, within payload and without collisions', () => {
  const state = initState()
  const orders = todaysOrders(state)
  const { bay } = state
  const { trips, unplaced } = planFor(orders, state)
  const ready = orders.filter((o) => ['Packed', 'To pack'].includes(o.stage))
  assert.deepEqual(unplaced, [])
  assert.deepEqual(ids(trips.flatMap((t) => t.packages)), ids(ready))
  const axes = [
    ['x', 'l', bay.length],
    ['y', 'w', bay.width],
    ['z', 'h', bay.height],
  ]
  for (const { packages } of trips) {
    assert.ok(packages.reduce((sum, p) => sum + p.weight, 0) <= bay.payload)
    for (const [i, p] of packages.entries()) {
      assert.deepEqual([p.l, p.w, p.h].sort(), [...p.dims].sort())
      for (const [pos, size, limit] of axes) {
        assert.ok(p[pos] >= 0 && p[pos] + p[size] <= limit)
      }
      for (const q of packages.slice(i + 1)) {
        assert.ok(
          axes.some(([a, s]) => p[a] + p[s] <= q[a] || q[a] + q[s] <= p[a]),
          `overlap: ${p.id} and ${q.id}`,
        )
      }
    }
  }
})

test('parallel packing skips packed orders and trips wait for the previous depot return', () => {
  const state = initState()
  state.bay.payload = 9
  const orders = ['UPS', 'FedEx', 'USPS', 'UPS'].map((carrier, id) => ({
    id,
    carrier,
    qty: 1,
    stage: id === 3 ? 'Packed' : 'To pack',
  }))
  const { blocks, trips, end } = planFor(orders, state)
  const packing = blocks.filter((b) => b.ids)
  assert.deepEqual(
    packing.map((b) => b.ids),
    [[0, 2], [1]],
  )
  assert.equal(trips.length, 2)
  let cursor = state.shift + 2 * state.pace
  for (const trip of trips) {
    assert.equal(trip.start, cursor)
    assert.equal(trip.depart, trip.start + 5)
    assert.deepEqual(
      trip.route.map((r) => r.key),
      [...trip.stops, 'Depot'],
    )
    assert.deepEqual(ids(trip.route.flatMap((r) => r.packages)), ids(trip.packages))
    cursor = trip.depart
    for (const leg of trip.route) {
      assert.equal(leg.depart, cursor)
      assert.equal(leg.arrival, cursor + leg.drive)
      cursor = leg.arrival + leg.drop
    }
    assert.equal(trip.end, cursor)
  }
  assert.equal(end, cursor)
})
