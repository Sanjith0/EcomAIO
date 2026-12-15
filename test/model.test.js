import test from 'node:test'
import assert from 'node:assert/strict'
import {
  adDays,
  archives,
  best,
  boxes,
  heldId,
  initState,
  packingOptions,
  planFor,
  purchase,
  stats,
  stockFor,
  todaysOrders,
  videoStats,
} from '../src/model.js'

test('approving the held order books one label without reserving a second carton', () => {
  const state = initState()
  const before = todaysOrders(state)
  const after = todaysOrders({ ...state, rate: best.index })
  const held = (orders) => orders.find((o) => o.id === heldId)
  assert.equal(held(before).stage, 'On hold')
  assert.equal(held(after).stage, 'To pack')
  assert.equal(held(after).carrier, 'UPS')
  assert.equal(stats(before).holds, 87.52)
  assert.deepEqual(stats(after), {
    ...stats(before),
    labels: 53,
    holds: 0,
    spend: 1065.58,
    avg: 20.11,
  })
  assert.equal(stockFor(before)[2].used, 3)
  assert.deepEqual(
    stockFor(after).map((p) => p.used),
    stockFor(before).map((p) => p.used),
  )
})

test('FBA and held sales count as revenue but not booked labels or dispatches', () => {
  const held = archives[0].find((o) => o.id === heldId)
  const fba = archives[0].find((o) => o.fba)
  const orders = [held, fba]
  assert.deepEqual(stats(orders), {
    orders: 2,
    sales: held.sales + fba.sales,
    spend: 0,
    avg: 0,
    labels: 0,
    holds: held.cost,
    fba: 1,
  })
  assert.deepEqual(planFor(orders, initState()).packages, [])
  assert.deepEqual(
    stockFor(orders).map((p) => p.used),
    [0, 0, 1, 0, 8, 2],
  )
})

test('three units favor one dimensional-weight triple over split or oversized cartons', () => {
  const options = packingOptions(3)
  const [winner] = options
  assert.deepEqual(winner.cartons, [boxes[2]])
  assert.deepEqual(winner.rates[0].billable, [64])
  assert.equal(winner.rates[0].quote, 37.06)
  assert.equal(winner.materials, 5.26)
  assert.deepEqual(
    options.map((o) => o.total),
    [42.32, 47.81, 53.76, 65.14],
  )
  assert.equal(options.find((o) => o.cartons.includes(boxes[3])).rates[0].oversize, 18)
})

test('restock rounds a 16-carton shortfall up to two 15-packs', () => {
  const demand = Array.from({ length: 5 }, () => ({ qty: 3, stage: 'Packed' }))
  const stock = stockFor(demand)
  assert.equal(stock[2].left, 0)
  assert.equal(stock[2].reorder, 2)
  const order = purchase(stock.map((p) => p.reorder))
  assert.equal(order.lines.length, 1)
  assert.equal(order.lines[0].qty, 30)
  assert.equal(order.subtotal, 157.8)
  assert.equal(order.ship, 18.5)
  assert.equal(order.tax, 13.02)
  assert.equal(order.total, 189.32)
})

test('an empty cart incurs no shipping or tax', () => {
  assert.deepEqual(purchase([]), { lines: [], subtotal: 0, ship: 0, tax: 0, total: 0 })
})

test('creator and paid credits share receipts; only paid revenue deducts the discount', () => {
  const sales = archives[0].filter((o) => o.channel === 'TikTok')
  const paid = adDays.at(-1)
  const receipts = paid.rows.flatMap((row) => row.receipts)
  const creators = videoStats.flatMap((v) => v.receipts).filter((o) => o.day === 0)
  assert.equal(creators.length, 15)
  assert.equal(paid.stats.attributedOrders, 16)
  assert.equal(new Set([...creators, ...receipts].map((o) => o.id)).size, 16)
  const discounted = receipts.find((o) => o.discount === 6)
  assert.ok(creators.includes(discounted))
  assert.equal(paid.stats.attributedSales, stats(receipts).sales - 6)
  assert.equal(stats(sales).orders, 19)
  assert.equal(sales.filter((o) => o.id === discounted.id).length, 1)
})
