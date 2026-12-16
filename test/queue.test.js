import test from 'node:test'
import assert from 'node:assert/strict'
import { best, heldId, initState, todaysOrders } from '../src/model.js'
import { estimatePacking } from '../src/packing.js'
import { matchOrders, previewOrders, savingsFor } from '../src/packing/queue.js'

const orders = todaysOrders(initState())
const settings = { mode: 'exact', lb: 3, pad: 0, stack: true, days: 0, qty: 2, dest: 1 }

test('pending merchant queue puts the hold first, then larger orders', () => {
  const previews = previewOrders(orders, settings)
  assert.equal(previews.length, 19)
  assert.equal(previews[0].order, orders[0])
  assert.equal(previews[0].order.stage, 'On hold')
  assert.deepEqual(
    previews.slice(0, 6).map(({ order }) => order.qty),
    [2, 3, 2, 2, 2, 1],
  )
  assert.ok(
    previews.every(({ order }) => !order.fba && ['To pack', 'On hold'].includes(order.stage)),
  )
  assert.deepEqual(previewOrders([{ ...orders[0], fba: true }], settings), [])
  assert.deepEqual(savingsFor(previews), { count: 5, held: 1, savings: 30.22 })
})

test('stepped pricing reaches every pending estimate without changing the held quote', () => {
  const previews = previewOrders(orders, { ...settings, stepped: true })
  assert.deepEqual(savingsFor(previews), { count: 5, held: 1, savings: 50.38 })
  assert.equal(previews[0].savings, 8.34)
  assert.equal(previews[0].best.total, 27.36)
  assert.equal(previews[0].order.cost, 48.32)
})

test('queue compares against two singles only, regardless of approval, until packed', () => {
  const state = initState()
  const queue = () => previewOrders(todaysOrders(state), settings)
  const [held] = queue()
  assert.equal(held.order.id, heldId)
  assert.equal(held.best.total, 22.95)
  assert.equal(held.savings, 5.49)
  state.rate = best.index
  const approved = queue()
  assert.equal(approved[0].order.qty, 3)
  assert.equal(approved.find((p) => p.order.id === heldId).savings, 5.49)
  assert.deepEqual(savingsFor(approved), { count: 5, held: 0, savings: 30.22 })
  state.packed[heldId] = true
  assert.ok(!queue().some((p) => p.order.id === heldId))
})

test('each independent total uses its order quantity and destination but respects all other settings', () => {
  const custom = { ...settings, mode: 'stock', lb: 15, pad: 1.5, stack: false, days: 2 }
  const previews = previewOrders(orders, custom)
  for (const { order, best } of previews) {
    const quote = estimatePacking({ ...custom, dest: order.dest, qty: order.qty })
    assert.deepEqual(best, quote.best)
    assert.equal(best.cartons.length, order.qty)
  }
  assert.deepEqual(savingsFor(previews), { count: 5, held: 1, savings: 0 })
})

test('search matches across fields and recomputes the baseline for just those orders', () => {
  const previews = previewOrders(orders, settings)
  assert.deepEqual(matchOrders(previews, 'Denver Co #10482'), [previews[0]])
  const portland = matchOrders(previews, 'TikTok Shop  PORTLAND')
  assert.deepEqual(savingsFor(portland), { count: 1, held: 0, savings: 6.53 })
  assert.deepEqual(matchOrders(previews, 'missing'), [])
  assert.deepEqual(savingsFor(matchOrders(previews, 'Chicago')), { count: 0, held: 0, savings: 0 })
})

test('unavailable estimates stay inspectable and never count as free shipments', () => {
  for (const [options, reason] of [
    [{ days: 1 }, 'No rate within deadline'],
    [{ mode: 'stock', pad: 3 }, 'No carton fits'],
  ]) {
    const previews = previewOrders(orders, { ...settings, ...options })
    assert.equal(previews.length, 19)
    assert.ok(
      previews.every(
        (row) => row.best === null && row.savings === null && row.unavailable === reason,
      ),
    )
    assert.equal(savingsFor(previews).count, 0)
  }
})
