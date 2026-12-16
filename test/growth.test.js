import test from 'node:test'
import assert from 'node:assert/strict'
import { allocation, comparison, draftFor, outcome, readiness } from '../src/creator/audience.js'

test('a new workspace has no sample creative, seed assertion, spend or orders', () => {
  const fresh = draftFor()
  assert.equal(fresh.split, 50)
  assert.equal(fresh.seed, 'unknown')
  for (const field of [
    'creative',
    'budget',
    'broadSpend',
    'buyerSpend',
    'broadOrders',
    'buyerOrders',
  ]) {
    assert.equal(fresh[field], '')
  }
  assert.equal(allocation(fresh), null)
  const saved = { creative: '', budget: '55.55', split: 30 }
  assert.deepEqual(draftFor(saved, { creative: 'Sample', budget: '500' }), { ...fresh, ...saved })
})

test('splits conserve every cent across odd budgets; empty, invalid and one-sided plans are rejected', () => {
  for (const budget of ['12.01', '0.15', '1200.92', '798005.05']) {
    for (let split = 10; split <= 90; split += 5) {
      const result = allocation({ budget, split })
      assert.equal(result.broad + result.buyer, Math.round(Number(budget) * 100))
      assert.ok(result.broad > 0 && result.buyer > 0)
    }
  }
  assert.deepEqual(allocation({ budget: '820.85', split: 55 }), { broad: 45147, buyer: 36938 })
  for (const budget of ['0', '0.01', '', '-2', 'NaN', '1e3', '100.123', '999999999'])
    assert.equal(allocation({ budget, split: 50 }), null)
  for (const split of [-5, 0, 1.1, 100, NaN])
    assert.equal(allocation({ budget: '500', split }), null)
})

test('the seed review never asserts eligibility or transforms a draft into a live campaign', () => {
  const empty = draftFor({ budget: '500' })
  assert.match(readiness(empty), /creative/)
  const draft = { ...empty, creative: 'New release' }
  assert.match(readiness(draft), /permission/)
  assert.match(readiness({ ...draft, seed: 'unavailable' }), /unspent/)
  assert.match(readiness({ ...draft, seed: 'reviewed' }), /cannot verify/)
})

test('compares only entered results, not planned budget or percent allocation', () => {
  const draft = draftFor({
    budget: '500',
    broadSpend: '150',
    broadOrders: '6',
    buyerSpend: '180',
    buyerOrders: '10',
  })
  assert.equal(outcome(draft, 'broad').cost, 2500)
  assert.equal(outcome(draft, 'buyer').cost, 1800)
  assert.match(comparison(draft), /Buyer lookalike cost \$7.00 less/)
  assert.equal(comparison(draft), comparison({ ...draft, budget: '20', split: 70 }))
  assert.match(comparison({ ...draft, broadOrders: '10' }), /Broad cost \$3.00 less/)
  assert.match(
    comparison({ ...draft, broadOrders: '10', buyerSpend: '150' }),
    /same per first order/,
  )
})

test('missing, zero and invalid numbers cannot yield a false winner', () => {
  const draft = draftFor({ broadSpend: '75', broadOrders: '6', buyerSpend: '5' })
  assert.equal(outcome(draft, 'buyer').cost, null)
  assert.match(comparison(draft), /Enter actual spend/)
  assert.match(comparison({ ...draft, buyerOrders: '0' }), /zero first orders/)
  for (const buyerOrders of ['-1', '2.5', '7x'])
    assert.match(comparison({ ...draft, buyerOrders }), /whole first-order/)
  for (const buyerSpend of ['0', '-1', '1.001', 'x'])
    assert.match(comparison({ ...draft, buyerSpend, buyerOrders: '1' }), /positive spend/)
})
