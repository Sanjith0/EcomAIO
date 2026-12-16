import test from 'node:test'
import assert from 'node:assert/strict'
import { initialLaunch, launchSummary, manifest } from '../src/launch/launch.js'
import { initState, planFor, todaysOrders, sampleRates } from '../src/model.js'
import { chart, journey, positionAt } from '../src/garage/routes.js'

test('launch map uses both local loads, including two separate returns to the garage', () => {
  const { trips } = manifest(launchSummary(initialLaunch()))
  const route = journey(trips)
  assert.deepEqual(
    route.legs.map(({ from, to, trip }) => [trip, from, to]),
    [
      [0, 'Depot', 'UPS'],
      [0, 'UPS', 'FedEx'],
      [0, 'FedEx', 'Depot'],
      [1, 'Depot', 'USPS'],
      [1, 'USPS', 'Depot'],
    ],
  )
  assert.equal(route.meters, 14695)
  assert.deepEqual(positionAt(route, 0).point, positionAt(route, 1).point)
  assert.equal(positionAt(route, 1).arrived, 'Depot')
  for (const [index, leg] of route.legs.entries()) {
    const next = route.legs[index + 1]
    const stop = positionAt(route, leg.end)
    assert.equal(stop.index, index)
    assert.equal(stop.arrived, leg.to)
    if (next) assert.deepEqual(positionAt(route, next.start).point, stop.point)
    const [x, y] = chart.stops[leg.to]
    assert.ok(Math.hypot(stop.point[0] - x, stop.point[1] - y) < 5)
    const middle = positionAt(route, (leg.start + leg.end) / 2)
    assert.ok(Math.abs(middle.current - 0.5) < 1e-9)
    assert.ok(Number.isFinite(middle.angle))
  }
})

test('daily routes follow the actual planned stop order after every sample service choice', () => {
  for (const rate of [null, ...sampleRates.map((r) => r.index)]) {
    const s = { ...initState(), rate }
    const { trips } = planFor(todaysOrders(s), s)
    const route = journey(trips)
    assert.deepEqual(
      route.legs.map((leg) => leg.to),
      trips.flatMap((t) => t.route.map((stop) => stop.key)),
    )
    const frame = positionAt(route, 0.345)
    positionAt(route, 0.85)
    assert.deepEqual(positionAt(route, 0.345), frame)
  }
})

test('all sample legs are directed and connect without fabricated fallback lines', () => {
  for (const from of Object.keys(chart.stops)) {
    const joins = []
    for (const to of Object.keys(chart.stops)) {
      if (to === from) continue
      const points = chart.routes[from][to]
      assert.ok(points.length > 2)
      joins.push(points[0], chart.routes[to][from].at(-1))
      const length = points
        .slice(1)
        .reduce((sum, [x, y], i) => sum + Math.hypot(x - points[i][0], y - points[i][1]), 0)
      assert.ok(Math.abs(length / chart.projection.unitsPerMeter - chart.meters[from][to]) < 5)
    }
    assert.ok(joins.every((p) => p[0] === joins[0][0] && p[1] === joins[0][1]))
  }
  assert.equal(journey([]), null)
  assert.equal(journey([{ stops: ['Unknown'] }]), null)
})
