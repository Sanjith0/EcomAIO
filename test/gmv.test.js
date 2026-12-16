import test from 'node:test'
import assert from 'node:assert/strict'
import { clipSignal, gmvReview } from '../src/creator/gmv.js'
import { videoStats, adDays } from '../src/model.js'

const cents = (dollars) => Math.round(dollars * 100)
const total = (rows, key) => rows.reduce((n, row) => n + cents(row[key]), 0)

test('ranks affiliate clips by product-click conversion and moves only the planned boost', () => {
  const data = structuredClone({ videoStats, adDays })
  const { rows, budget, moved, excluded, winners } = gmvReview()
  assert.deepEqual(
    { budget, moved, excluded, winners },
    { budget: 200, moved: 100, excluded: [1, 3], winners: [0, 2] },
  )
  assert.deepEqual(
    rows.map(({ id, hold, before, after, reason, action }) => [
      id,
      hold,
      before,
      after,
      reason,
      action,
    ]),
    [
      [0, 0.54, 60, 120, null, 'boost'],
      [2, 0.48, 40, 80, null, 'boost'],
      [1, 0.09, 60, 0, 'retention', 'exclude'],
      [3, 0.32, 40, 0, 'conversion', 'exclude'],
    ],
  )
  assert.deepEqual(
    rows.map((r) => (100 * r.conversion).toFixed(1)),
    ['8.0', '6.4', '5.0', '3.8'],
  )
  assert.deepEqual(
    rows.map((r) => r.orders),
    [48, 27, 27, 12],
  )
  assert.equal(rows[0].product, 'Trail Cooler')
  assert.equal(rows[0].gmv, 3792)
  for (const row of rows) {
    assert.equal(row.receipts, videoStats[row.id].receipts)
    assert.equal(row.conversion, row.receipts.length / row.clicks)
    assert.equal(row.viewsAtSix / row.views, row.hold)
  }
  assert.deepEqual({ videoStats, adDays }, data)
})

test('overrides keep a clip at its old allocation, without boosting a flagged clip', () => {
  const result = gmvReview({ kept: [1] })
  assert.deepEqual(result.excluded, [3])
  assert.equal(result.moved, 40)
  assert.deepEqual(
    result.rows.map((r) => r.after),
    [84, 56, 60, 0],
  )
  const kept = gmvReview({ kept: [1, 3] })
  assert.equal(kept.moved, 0)
  assert.ok(kept.rows.every((r) => r.action === 'keep' && r.delta === 0))
  assert.deepEqual(gmvReview({ kept: [0, 2] }).excluded, [])
  assert.equal(gmvReview().moved, 100)
})

test('a daily draft conserves every cent across all combinations of exclusions', () => {
  for (const budget of [1, 10.03, 80.19, 99.99, 200, 501.93, 1000000]) {
    for (let mask = 0; mask < 16; mask++) {
      const kept = [0, 1, 2, 3].filter((id) => mask & (1 << id))
      const { rows, moved, excluded } = gmvReview({ kept, budget })
      assert.equal(total(rows, 'before'), cents(budget))
      assert.equal(total(rows, 'after'), cents(budget))
      assert.equal(total(rows, 'delta'), 0)
      assert.equal(
        total(
          rows.filter((r) => r.delta > 0),
          'delta',
        ),
        cents(moved),
      )
      assert.equal(
        total(
          rows.filter((r) => excluded.includes(r.id)),
          'before',
        ),
        cents(moved),
      )
      assert.ok(rows.every((r) => r.after >= 0 && (!kept.includes(r.id) || r.before === r.after)))
    }
  }
  for (const budget of [0, -20, NaN, '500', 1000001, 2.999, Infinity]) {
    assert.throws(() => gmvReview({ budget }), RangeError)
  }
})

test('the cutoffs are inclusive and invalid or insufficient evidence requires review', () => {
  const edge = { clicks: 300, conversion: 0.06, hold: 0.2 }
  assert.equal(clipSignal(edge), null)
  assert.equal(clipSignal({ ...edge, conversion: 0.059 }), 'conversion')
  assert.equal(clipSignal({ ...edge, conversion: 0.01, hold: 0.19 }), 'retention')
  for (const overrides of [
    { clicks: 299 },
    { clicks: 301.1 },
    { hold: NaN },
    { hold: -1 },
    { hold: null },
    { conversion: null },
    { conversion: 1.5 },
  ]) {
    assert.equal(clipSignal({ ...edge, ...overrides }), 'review')
  }
})
