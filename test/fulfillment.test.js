import test from 'node:test'
import assert from 'node:assert/strict'
import {
  batchSize,
  calendar,
  compareServices,
  dispatchPlan,
  layouts,
  quoteTotal,
  restock,
  validSlot,
} from '../src/store/fulfillment.js'

test('protected dimensions, partial grids and split shipments account for exactly 1–12 items', () => {
  const dims = [14, 11.5, 8]
  assert.deepEqual(layouts(null, 1), [])
  for (const invalid of [-1, 0, 1.1, 13, NaN]) assert.deepEqual(layouts(dims, invalid), [])
  for (let qty = 1; qty <= 12; qty++) {
    const plans = layouts(dims, qty)
    assert.equal(plans[0].groups[0].units, qty)
    assert.equal(plans.at(-1).groups[0].count, qty)
    if (qty > 2) {
      const split = plans.find((plan) => plan.name === 'Two parcels')
      assert.equal(
        split.groups.reduce((sum, g) => sum + g.count, 0),
        2,
      )
    }
    for (const { groups } of plans) {
      assert.equal(
        groups.reduce((total, g) => total + g.count * g.units, 0),
        qty,
      )
      for (const { grid, inside, units } of groups) {
        const [x, y, z] = grid
        assert.ok(x * y * z >= units)
        assert.ok(x * y * (z - 1) < units)
        assert.deepEqual(
          inside,
          grid.map((n, i) => n * dims[i]),
        )
      }
    }
  }
})

test('stock suggestions check each interior edge after rotation, plus shelf count per plan', () => {
  const box = { sku: 'S-1', stock: 1, length: 10, width: 15, height: 14 }
  const tight = { ...box, sku: 'S-2', width: 13.99, height: 13.99 }
  const big = { ...box, sku: 'S-3', length: 35 }
  const plans = layouts([14, 5, 10], 2, [big, tight, box])
  const side = plans.find((p) => p.name === 'Side by side')
  assert.equal(side.groups[0].box.sku, box.sku)
  assert.equal(plans.at(-1).groups[0].box, undefined)
  const split = layouts([14, 5, 10], 3, [box]).find((p) => p.name === 'Two parcels')
  assert.equal(split.groups[0].box.sku, box.sku)
  assert.equal(split.groups[1].box, undefined)
  assert.equal(box.stock, 1)
  assert.equal(layouts([1, 2, 3], 1, [{ ...box, stock: 0 }])[0].groups[0].box, undefined)
})

test('quotes require both whole-shipment costs and service details, with a real cutoff and explicit zero', () => {
  const quote = { service: 'Ground', days: '3', postage: '19.90', packaging: '.15' }
  assert.deepEqual(quoteTotal(quote, 3), { total: 20.05 })
  assert.deepEqual(quoteTotal(quote, '0'), { total: 20.05, reason: 'Too slow' })
  assert.equal(quoteTotal({ ...quote, postage: '0', packaging: '0' }).total, 0)
  for (const invalid of [
    { postage: '' },
    { packaging: '0.009' },
    { packaging: null },
    { postage: -2 },
    { days: 1.2 },
    { days: null },
    { service: ' ' },
  ]) {
    assert.equal(quoteTotal({ ...quote, ...invalid }).reason, 'Incomplete')
  }
})

test('multiple services rank globally without reordering input fields; edits and removal recompute', () => {
  const plans = layouts([8, 5, 2], 2)
  const scope = 'order-1'
  const { rows } = compareServices(plans, {}, scope)
  assert.ok(rows.every((row) => row.entries.length === 1 && row.prices[0].reason === 'Incomplete'))
  const slow = { service: 'Slow', days: '5', postage: '6', packaging: '1.50' }
  const fast = { service: 'Fast', days: '2', postage: '8', packaging: '1.50' }
  const other = { service: 'Express', days: '1', postage: '9.50', packaging: '1.50' }
  const quotes = { [rows[0].id]: [slow, fast, {}], [rows[1].id]: [other] }
  const compare = (limit) => compareServices(plans, { scope, quotes, limit }, scope)
  let summary = compare('2')
  assert.equal(summary.count, 3)
  assert.equal(summary.qualifying, 2)
  assert.equal(summary.best.quote.service, 'Fast')
  assert.equal(summary.best.total, 9.5)
  assert.equal(summary.next.total, 11)
  assert.equal(summary.rows[0].prices[0].reason, 'Too slow')
  assert.equal(compare('').best.quote.service, 'Slow')
  assert.equal(compare('0').best, undefined)
  quotes[rows[1].id] = [{ ...other, postage: '8' }]
  assert.equal(compare('2').ties, 2)
  quotes[rows[0].id] = [slow]
  summary = compare('2')
  assert.equal(summary.ties, 1)
  assert.equal(summary.best.name, rows[1].name)
})

test('service quotes are scoped to the order, size and selected stock; new reports start empty', () => {
  const plans = layouts([8, 5, 2], 1)
  const scope = 'first'
  const { rows } = compareServices(plans, {}, scope)
  const data = {
    scope,
    quotes: { [rows[0].id]: [{ service: 'Test', days: 1, postage: 4, packaging: 0 }, {}] },
  }
  assert.equal(compareServices(plans, data, scope).count, 1)
  const stock = layouts([8, 5, 2], 1, [{ sku: 'A-11', length: 10, width: 6, height: 3, stock: 1 }])
  for (const fresh of [
    compareServices(plans, data, 'changed'),
    compareServices(stock, data, scope),
    compareServices(plans, {}, scope),
  ]) {
    assert.equal(fresh.count, 0)
    assert.equal(fresh.best, undefined)
    assert.deepEqual(fresh.rows[0].entries, [{}])
  }
})

test('Uline draft rounds up by bundle but gives Quick Order quantities in units', () => {
  const box = { sku: 'S-101', stock: 12, reorder: 33, bundle: 10, price: 1.1 }
  const tape = { sku: 'S-102', stock: 100, reorder: 30, bundle: 6, price: 2 }
  const { text, total } = restock([box, tape])
  assert.equal(text, 'S-101, 30')
  assert.equal(total, 33)
  assert.equal(restock([box, tape], { 'S-101': '2', 'S-102': '1' }).text, 'S-101, 20\nS-102, 6')
  for (const packs of [-1, '', 0, 1.2]) assert.equal(restock([box], { 'S-101': packs }).text, '')
  assert.equal(restock([{ ...box, price: null }]).total, null)
  assert.equal(restock([{ ...box, stock: null }]).text, '')
  assert.equal(restock([{ ...box, sku: 'S-101\nS-102, 33' }]).text, '')
})

const order = {
  key: 'amazon:private',
  channel: 'Amazon',
  id: 'private',
  fulfillment: 'Merchant',
  status: 'Open',
  carrier: 'UPS',
  length: 8,
  width: 6,
  height: 5,
  weight: 4,
}
const bay = { length: 24, width: 14, height: 12, payload: 7 }
test('dispatch separates holds, wrong status and platform orders from eligible shipments', () => {
  const orders = [
    order,
    { ...order, status: 'Packed', key: 'second', carrier: 'fedex' },
    ...['Shipped', 'Cancelled', 'Unknown'].map((status) => ({ ...order, status })),
    ...['FBA', 'Platform', 'Unknown'].map((fulfillment) => ({ ...order, fulfillment })),
    { ...order, carrier: 'unspecified' },
    { ...order, width: null },
    { ...order, weight: 0 },
    { ...order, labels: 2 },
    { ...order, conflict: true },
    { ...order, length: 25 },
    { ...order, weight: 8 },
  ]
  for (const badBay of [null, { ...bay, payload: 0 }, { ...bay, width: null }]) {
    assert.equal(dispatchPlan(orders, badBay).trips.length, 0)
  }
  const result = dispatchPlan(orders, bay)
  assert.equal(result.waiting, 9)
  assert.equal(result.held.length, 5)
  assert.match(result.held.at(-2).reason, /Multiple labels/)
  assert.match(result.held.at(-1).reason, /Conflicting/)
  assert.equal(result.unplaced.length, 2)
  assert.equal(result.trips.length, 2)
  assert.deepEqual(result.trips.flatMap((t) => t.stops).sort(), ['FedEx', 'UPS'])
})

test('the bounded batch covers every eligible package once', () => {
  const orders = Array.from({ length: batchSize + 3 }, (_, i) => ({ ...order, key: i }))
  const first = dispatchPlan(orders, bay)
  const second = dispatchPlan(orders, bay, 1)
  assert.equal(first.packages.length, batchSize)
  assert.equal(second.packages.length, 3)
  const keys = [...first.trips, ...second.trips].flatMap((t) => t.packages.map((p) => p.key))
  assert.equal(new Set(keys).size, orders.length)
})

test('calendar requires valid ordered slots and exports local tentative events without recipients or order IDs', () => {
  const { trips } = dispatchPlan([order, { ...order, key: 'second' }], bay)
  const a = { start: '2026-12-15T10:00', end: '2026-12-15T11:30' }
  const b = { start: a.end, end: '2026-12-15T13:30' }
  assert.equal(validSlot({ ...a, start: '2026-02-30T09:30' }), false)
  assert.equal(calendar(trips, [a]), '')
  assert.equal(calendar(trips, [a, a]), '')
  assert.equal(calendar(trips, [a, { ...b, end: b.start }]), '')
  const output = calendar(trips, [a, b])
  assert.equal(output.match(/BEGIN:VEVENT/g).length, 2)
  assert.match(output, /DTSTART:20261215T100000\r\nDTEND:20261215T113000\r\n/)
  assert.match(output, /STATUS:TENTATIVE/)
  assert.doesNotMatch(output, /private|TZID|ATTENDEE|ORGANIZER|METHOD|VALARM/i)
  assert.ok(output.endsWith('END:VCALENDAR\r\n'))
})
