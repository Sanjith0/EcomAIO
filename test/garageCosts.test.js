import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_COSTS, weeklyComparison } from '../src/garage/costs.js'

const compare = (edits) => weeklyComparison({ ...DEFAULT_COSTS, ...edits })

test('weekly local handoff counts daily fuel and time once, not once per run', () => {
  assert.deepEqual(weeklyComparison(), {
    fuelTotal: 28,
    laborTotal: 112,
    drive: 140,
    uspsTotal: 185.5,
    pickup: 263.5,
    savings: 123.5,
  })
  const shortWeek = compare({ days: '5', pickups: '3' })
  assert.equal(shortWeek.drive, 100)
  assert.equal(shortWeek.pickup, 157.5)
  assert.equal(shortWeek.savings, 57.5)
})

test('free USPS changes the recommendation without removing UPS or FedEx fees', () => {
  const free = compare({ usps: 0 })
  assert.equal(free.uspsTotal, 0)
  assert.equal(free.pickup, 78)
  assert.equal(free.savings, -62)
  assert.deepEqual(free, compare({ pickups: '0' }))
  assert.equal(weeklyComparison().savings, 123.5)
})

test('signed difference stays exact at a tie and a cent either side', () => {
  const rates = { fuel: '0.10', labor: '0.20', usps: '0.29', ups: '0.03' }
  assert.equal(compare({ ...rates, fedex: '0.04' }).savings, 0)
  assert.equal(compare({ ...rates, fedex: '0.03' }).savings, -0.01)
  assert.equal(compare({ ...rates, fedex: '0.05' }).savings, 0.01)
})

test('invalid assumptions never imply zero cost or a saving', () => {
  for (const invalid of ['', -1, '1.005', '1e3', null, undefined, NaN, Infinity, 10000]) {
    assert.equal(compare({ labor: invalid }), null)
  }
  for (const invalid of ['', -1, '1.5', '8']) {
    assert.equal(compare({ days: invalid }), null)
    assert.equal(compare({ pickups: invalid }), null)
  }
  assert.equal(compare({ days: 0 }), null)
})
