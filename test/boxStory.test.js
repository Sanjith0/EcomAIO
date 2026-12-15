import test from 'node:test'
import assert from 'node:assert/strict'
import { estimatePacking } from '../src/packing.js'
import {
  compareSizes,
  comparisonText,
  defaults,
  orderBy,
  packingQuestion,
  shapeText,
  shortSize,
  stackWinsOnMaterials,
} from '../src/packing/present.js'
import { boxChapters, boxMarks, fitAt, fitStory } from '../src/studio/boxStory.js'
import { duration, rateAt, story } from '../src/studio/story.js'

test('the episode and the interactive table price the same four layouts and sixteen services', () => {
  const { single, pair, plans, examples, apart, saving, rateCount } = fitStory
  assert.deepEqual(single, estimatePacking({ qty: 1 }).best)
  assert.equal(single.total, 14.22)
  assert.deepEqual(plans, compareSizes(defaults).plans)
  assert.equal(rateCount, 16)
  assert.equal(pair, plans[0])
  assert.equal(apart, plans.at(-1))
  assert.deepEqual(
    examples.map((p) => [shapeText(p), shortSize(p), p.postage, p.materials, p.total]),
    [
      ['End to end', '30 × 12 × 10', 19.91, 3.26, 23.17],
      ['Side by side', '15 × 24 × 10', 19.91, 3.15, 23.06],
      ['Stacked', '15 × 12 × 20', 19.91, 3.04, 22.95],
      ['Separate boxes', '2 × (15 × 12 × 10)', 24.3, 4.14, 28.44],
    ],
  )
  assert.deepEqual(
    examples.map((p) => p.cartons.reduce((s, b) => s + b.area, 0)),
    [1560, 1500, 1440, 1800],
  )
  assert.equal(pair.rate.carrier, 'UPS')
  assert.equal(apart.rate.carrier, 'USPS')
  assert.equal(saving, 5.49)
  assert.equal(
    comparisonText(pair.total, apart, pair.total, 2, 'total'),
    'Save $5.49 vs. $28.44 shipped separately.',
  )
  assert.equal(
    comparisonText(pair.postage, apart, pair.postage, 2, 'postage'),
    'Save $4.39 vs. $24.30 shipped separately.',
  )
  assert.equal(
    comparisonText(examples[1].total, apart, pair.total, 2, 'total'),
    '$0.11 above the lowest total.',
  )
})

test('show the cardboard explanation only when all three single cartons really tie on postage', () => {
  const { plans } = compareSizes(defaults)
  assert.equal(stackWinsOnMaterials(plans), true)
  const ranked = orderBy(plans, 'postage')
  assert.notEqual(ranked, plans)
  assert.deepEqual(
    ranked.slice(0, 3).map((p) => p.postage),
    [19.91, 19.91, 19.91],
  )
  assert.deepEqual(
    ranked.slice(0, 3).map((p) => p.total),
    [22.95, 23.06, 23.17],
  )
  for (const patch of [{ qty: 1 }, { qty: 3 }, { mode: 'stock' }, { days: 1 }, { stack: false }]) {
    assert.equal(stackWinsOnMaterials(compareSizes({ ...defaults, ...patch }).plans), false)
  }
  assert.equal(stackWinsOnMaterials([]), false)
})

test('custom sizes add one comparable choice without double-counting or repricing an existing size', () => {
  const exact = compareSizes(defaults, [15, 12, 20])
  assert.equal(exact.myPlan, exact.best)
  assert.equal(exact.plans.length, 4)
  const stock = compareSizes({ ...defaults, mode: 'stock', qty: 3 }, [32, 16, 16])
  assert.equal(stock.myPlan, stock.best)
  assert.equal(stock.myPlan.materials, 5.26)
  assert.equal(stock.myPlan.total, 42.32)
  const alternate = compareSizes(defaults, [16, 16, 23])
  assert.equal(alternate.plans.length, 5)
  assert.equal(shapeText(alternate.myPlan), 'Your box')
  assert.equal(alternate.myPlan.total, 32.26)
  assert.equal(alternate.best.total, 22.95)
  assert.equal(alternate.singles.total, 28.44)
  const customWins = compareSizes({ ...defaults, mode: 'stock' }, [15, 12, 20])
  assert.equal(customWins.best, customWins.myPlan)
  assert.equal(customWins.singles.total, 35.84)
})

test('a short carton and a missed deadline have different outcomes and neither fabricates a quote', () => {
  const narrow = compareSizes(defaults, [15, 12, 19.99])
  assert.equal(narrow.custom.capacity, 1)
  assert.equal(narrow.custom.plan, null)
  assert.equal(narrow.myPlan, undefined)
  assert.deepEqual(narrow.plans, estimatePacking().plans)
  const late = compareSizes({ ...defaults, days: 1 }, [16, 16, 23])
  assert.equal(late.custom.fits, true)
  assert.equal(late.myPlan.total, null)
  assert.equal(late.best, null)
  assert.equal(late.singles, null)
  assert.equal(
    comparisonText(null, null, null, 2, 'total'),
    'No service meets this delivery limit.',
  )
})

test('packing shortcuts select their own quantity and never merge a two-item estimate with the held label', () => {
  assert.deepEqual(
    boxChapters.map((c) => c.start),
    [0, 6, 15, 29, 42],
  )
  assert.deepEqual(
    boxChapters.map((c) => c.page),
    ['finder', 'finder', 'finder', 'shipping', 'dispatch'],
  )
  assert.deepEqual(
    boxChapters.slice(0, 3).map((c) => c.settings.qty),
    [1, 2, 2],
  )
  assert.equal(boxChapters[2].tab, 'rates')
  assert.ok(boxChapters[2].title.includes('$5.49'))
  assert.ok(boxChapters[3].description.includes(story.saving))
  assert.equal(story.order.qty, 3)
  assert.equal(story.order.stage, 'On hold')
  assert.equal(fitAt.length, fitStory.examples.length)
  assert.ok(fitAt.every((t) => t >= 6 && t < 15 && boxMarks.clicks.includes(t)))
  assert.equal(boxMarks.clicks.at(-1), rateAt)
  assert.ok([...boxMarks.events, ...boxMarks.clicks].every((t) => t >= 0 && t < duration))
  assert.deepEqual(boxMarks.types, [])
})

test('guided packing answers read the quantity, not the 15 × 12 × 10 item dimensions', () => {
  assert.deepEqual(packingQuestion('Which box for 15 × 12 × 10 in goods, two items?'), {
    qty: 2,
    mode: 'exact',
  })
  assert.deepEqual(packingQuestion('Stock box for 3 coolers?'), { qty: 3, mode: 'stock' })
  assert.deepEqual(packingQuestion('Can one box fit six items?'), { qty: 6, mode: 'exact' })
  assert.deepEqual(packingQuestion('What box for qty 12?'), { qty: 12, mode: 'exact' })
  assert.equal(packingQuestion('Box for 13 items?'), null)
  assert.equal(packingQuestion('How to pack 1.5 items?'), null)
})
