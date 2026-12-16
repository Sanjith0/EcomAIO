import test from 'node:test'
import assert from 'node:assert/strict'
import { boxes, buildRates, destinations, item, priceEach, round, vol } from '../src/model.js'
import { checkCarton, estimatePacking, makeCarton } from '../src/packing.js'

test('exact mode preserves all three axes, including the stacked envelope and singles', () => {
  const one = makeCarton([1, 1, 1])
  assert.deepEqual(one.inside, [15, 12, 10])
  assert.deepEqual(one.outside, [15.375, 12.375, 10.625])
  assert.deepEqual([one.area, one.price, one.tare], [900, 2.07, 1.08])
  assert.deepEqual(makeCarton([2, 1, 1], 0.25).inside, [30.5, 12.5, 10.5])
  const { plans, best, singles, rejected } = estimatePacking()
  assert.deepEqual(rejected, [])
  assert.deepEqual(plans.map((p) => p.cartons.map((b) => b.inside.join('x')).join('+')).sort(), [
    '15x12x10+15x12x10',
    '15x12x20',
    '15x24x10',
    '30x12x10',
  ])
  assert.equal(best, plans[0])
  assert.equal(best.total, 22.95)
  assert.equal(best.fill, 100)
  assert.deepEqual(singles.cartons, [one, one])
  assert.equal(singles.total, 28.44)
  assert.equal(estimatePacking({ qty: 3 }).plans.length, 7)
  const flat = estimatePacking({ stack: false })
  assert.equal(flat.plans.length, 3)
  assert.ok(flat.plans.every((p) => p.cartons.every((b) => b.grid[2] === 1)))
})

// Independent unbounded-change recurrence. Each axis-specific envelope or
// nonempty stock fill acts as one coin type. Distinct types can weigh the same.
function counts(types) {
  const ways = [1, ...Array(12).fill(0)]
  for (const n of types) for (let q = n; q <= 12; q++) ways[q] += ways[q - n]
  return ways
}

for (const mode of ['exact', 'stock']) {
  test(
    mode + ': every quantity has every unordered split exactly once, sorted by all-in cost',
    () => {
      const exact = []
      for (let k = 1; k <= 12; k++) {
        for (let i = 1; i <= k; i++)
          for (let j = 1; j <= k; j++) if (k % (i * j) === 0) exact.push(k)
      }
      const ways = counts(mode === 'exact' ? exact : [1, 1, 2, 1, 2, 3, 1, 2, 3])
      for (let qty = 1; qty <= 12; qty++) {
        const { plans, best, singles } = estimatePacking({ mode, qty })
        assert.equal(plans.length, ways[qty])
        assert.equal(best, plans[0])
        assert.equal(
          singles,
          plans.find((p) => p.cartons.every((b) => b.units === 1)),
        )
        assert.equal(new Set(plans.map((p) => p.id)).size, plans.length)
        const identities = new Set()
        for (const [i, p] of plans.entries()) {
          const key = p.cartons
            .map((b) => b.id + ':' + b.units)
            .sort()
            .join('|')
          assert.ok(!identities.has(key))
          identities.add(key)
          assert.equal(
            p.cartons.reduce((n, b) => n + b.units, 0),
            qty,
          )
          for (const b of p.cartons) {
            assert.ok(b.units >= 1 && b.units <= vol(b.grid))
            assert.ok(b.grid.every((n, axis) => n * b.orient[axis] <= b.inside[axis]))
            if (mode === 'exact') {
              assert.equal(vol(b.grid), b.units)
              assert.deepEqual(b.orient, item)
            }
          }
          assert.ok(Number.isInteger(p.fill) && p.fill > 0 && p.fill <= 100)
          assert.equal(p.total, round(p.materials + p.postage))
          assert.equal(p.rate, p.rates[0])
          assert.equal(new Set(p.rates.map((r) => r.index)).size, 4)
          assert.equal(p.rates.length, 4)
          assert.ok(p.rates.every((r, j) => !j || r.quote >= p.rates[j - 1].quote))
          if (i) {
            const prev = plans[i - 1]
            assert.ok(
              p.total > prev.total || (p.total === prev.total && p.rate.days >= prev.rate.days),
            )
          }
        }
      }
    },
  )
}

test('all four services match direct parcel rating including discounts, oversize and deadlines', () => {
  for (const mode of ['exact', 'stock']) {
    for (const [dest, lb, days, stepped = false] of [
      [1, 0.1, 0],
      [0, 3, 2],
      [11, 50, 7],
      [6, 3, 3, true],
    ]) {
      const { plans } = estimatePacking({ mode, qty: 5, dest, lb, days, stepped })
      for (const p of plans) {
        const expected = buildRates(p.cartons, lb, dest, stepped).map((r) => ({
          ...r,
          eligible: !days || r.days <= days,
        }))
        assert.deepEqual(p.rates, expected)
        assert.deepEqual(
          p.rate,
          expected.find((r) => r.eligible),
        )
        assert.equal(p.postage, p.rate.quote)
      }
    }
  }
})

test('impossible deadlines keep physical plans and all unqualified quotes without inventing a winner', () => {
  const { plans, best, singles } = estimatePacking({ days: 1 })
  assert.equal(plans.length, 4)
  assert.equal(best, null)
  assert.equal(singles, null)
  for (const plan of plans) {
    assert.deepEqual([plan.rate, plan.postage, plan.total], [null, null, null])
    assert.equal(plan.rates.length, 4)
    assert.ok(plan.rates.every((r) => !r.eligible))
  }
  assert.equal(estimatePacking({ days: 2 }).best.rate.service, '2Day')
  const result = checkCarton({ inside: [30, 12, 10], days: 1 })
  assert.equal(result.fits, true)
  assert.equal(result.plan.rate, null)
})

test('catalog mode uses SKU dimensions, tare and bundle prices; padding can exclude some or all sizes', () => {
  const { plans, best } = estimatePacking({ mode: 'stock', qty: 3 })
  assert.equal(best.total, 52.32)
  assert.equal(best.cartons[0].id, boxes[2].id)
  for (const b of plans.flatMap((p) => p.cartons)) {
    const stock = boxes.find((s) => s.id === b.id)
    assert.deepEqual(b.inside, stock.inside)
    assert.deepEqual(b.outside, stock.outside)
    assert.equal(b.tare, stock.tare)
    assert.equal(b.price, priceEach(stock, stock.bundle))
  }
  const flat = estimatePacking({ mode: 'stock', stack: false, qty: 3 })
  assert.ok(flat.plans.every((p) => p.cartons.every((b) => b.grid[2] === 1)))
  const some = estimatePacking({ mode: 'stock', pad: 0.6 })
  assert.deepEqual(
    some.rejected.map((b) => b.id),
    [boxes[0].id],
  )
  assert.ok(
    some.plans.every((p) =>
      p.cartons.every((b) => b.grid.every((n, i) => n * b.orient[i] + 1.2 <= b.inside[i])),
    ),
  )
  const none = estimatePacking({ mode: 'stock', pad: 3 })
  assert.equal(none.rejected.length, 4)
  assert.deepEqual([none.plans, none.best, none.singles], [[], null, null])
})

test('custom capacity rotates uniformly, respects height and walls, and permits a partial final layer', () => {
  const rotated = checkCarton({ inside: [20, 15, 12] })
  assert.deepEqual(rotated.orient, [10, 15, 12])
  assert.deepEqual(rotated.grid, [2, 1, 1])
  assert.equal(rotated.capacity, 2)
  assert.equal(rotated.plan.cartons.length, 1)
  const partial = checkCarton({ inside: [30, 24, 20], qty: 5 })
  assert.equal(partial.capacity, 8)
  assert.equal(partial.plan.cartons[0].units, 5)
  assert.equal(partial.plan.fill, 63)
  const floor = checkCarton({ inside: [15, 12, 30], qty: 2, stack: false })
  assert.deepEqual([floor.capacity, floor.fits, floor.plan], [1, false, null])
  const tiny = checkCarton({ inside: [100, 100, 9], qty: 1 })
  assert.deepEqual([tiny.capacity, tiny.fits, tiny.plan], [0, false, null])
  assert.equal(checkCarton({ inside: [16.06, 13.06, 11.06], qty: 1, pad: 0.53 }).fits, true)
  assert.equal(checkCarton({ inside: [16.06, 13.06, 11.059], qty: 1, pad: 0.53 }).fits, false)
})

test('reject invalid settings, unsafe dimensions and malformed grid counts without coercion', () => {
  for (const input of [
    { qty: 0 },
    { qty: 13 },
    { qty: 1.5 },
    { qty: '2' },
    { lb: 0 },
    { lb: 50.1 },
    { lb: NaN },
    { dest: -1 },
    { dest: destinations.length },
    { dest: 1.5 },
    { pad: -0.1 },
    { pad: 3.1 },
    { days: -1 },
    { days: 8 },
    { days: 1.5 },
    { stack: 'false' },
    { stepped: 'false' },
    { stepped: 1 },
  ]) {
    assert.throws(() => estimatePacking(input), RangeError)
    assert.throws(() => checkCarton({ inside: item, ...input }), RangeError)
  }
  assert.throws(() => estimatePacking({ mode: 'other' }), RangeError)
  for (const inside of [
    undefined,
    [],
    [1, 2],
    [1, 2, 3, 4],
    [1, -1, 2],
    [1, 0, 2],
    [1, 2, Infinity],
    [1, 2, NaN],
    Array(3),
  ]) {
    assert.throws(() => checkCarton({ inside }), RangeError)
    assert.throws(() => makeCarton(inside), RangeError)
  }
  assert.throws(() => makeCarton([2.5, 1, 1]), RangeError)
  assert.throws(() => makeCarton([2, 2, 4]), RangeError)
  assert.throws(() => makeCarton([1, 1, 1], -1), RangeError)
})
