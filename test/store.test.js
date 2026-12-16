import test from 'node:test'
import assert from 'node:assert/strict'
import { emptyStore } from '../src/store/helpers.js'
import { activity, ledger, withFeed } from '../src/store/ledger.js'
import { parseFeed, restoreSnapshot, snapshot, validateFeed } from '../src/store/parse.js'
import { setupSelection, sources } from '../src/store/sources.js'

const date = '2026-02-14'
const order = { id: '0012', date, status: 'Open', fulfillment: 'Merchant', qty: 2, sales: 40 }
const label = { id: '0012', date: '2026-02-15', shipping: 10.11, carrier: 'USPS' }
const feed = (id, ...rows) => validateFeed(id, rows)
const amazon = (...rows) => feed('amazon', ...rows)

test('new seller configuration can only preselect supported public sources', () => {
  assert.deepEqual(setupSelection(' walmart,ads,unused,amazon,ads '), ['amazon', 'walmart', 'ads'])
  assert.deepEqual(setupSelection(undefined), [])
  assert.equal(Object.keys(sources).length, 10)
  const a = emptyStore(),
    b = emptyStore()
  a.selected.push('amazon')
  a.drafts.a = { pitch: 'Example' }
  assert.deepEqual(b, emptyStore())
  assert.equal(ledger(b.feeds).orders.length, 0)
})

test('quoted CSV and TSV preserve identifiers; ignore buyers and buyer shipping', () => {
  const data = parseFeed(
    'amazon',
    '\uFEFFamazon-order-id,purchase-date,fulfillment-channel,order-status,quantity,item-price,buyer-email,shipping-price,sku\r\n00019,2026-02-14T09:00:01-06:00,AFN,Shipped,1,"$1,234.50",discard,5.25,"RED,BLUE"\r\n',
  )
  const [one] = data.rows
  assert.equal(one.id, '00019')
  assert.equal(one.sku, 'RED,BLUE')
  assert.equal(one.shipping, null)
  assert.equal(one.sales, 1234.5)
  assert.equal(one.fulfillment, 'FBA')
  assert.doesNotMatch(JSON.stringify(data), /discard|email|5\.25/)
  const tsv = parseFeed(
    'walmart',
    'po number\tdate\tstatus\tfulfillment\tsales\n100\t2/14/2026\tCreated\tSellerFulfilled\t0',
  )
  assert.equal(tsv.rows[0].status, 'Open')
  assert.equal(tsv.rows[0].date, date)
  assert.equal(tsv.rows[0].sales, 0)
})

test('missing or inconsistent facts cannot silently become a valid packing order', () => {
  const bad = [
    { ...order, qty: 1.1 },
    { ...order, sales: -2 },
    { ...order, sales: 0.123 },
    { ...order, currency: 'EUR' },
    { ...order, date: '2026-02-29' },
    { ...order, date: date + 'T25:91:00Z' },
    { ...order, id: 9_007_199_254_740_992 },
    { ...order, weight: 0 },
    { ...order, length: 4, width: 7 },
    { ...order, id: '' },
    { ...order, access_token: 'discard' },
  ]
  for (const row of bad) assert.throws(() => amazon(row), /Data row 1/)
  assert.throws(() => feed('tiktok', { ...order, fulfillment: 'FBA' }), /Amazon/)
  assert.throws(() => amazon(order, order), /duplicate record/)
  assert.throws(() => validateFeed('amazon', Array(25001).fill(order)), /25,001/)
  assert.throws(() => parseFeed('amazon', JSON.stringify(feed('walmart', order))), /another source/)
  assert.throws(() => parseFeed('amazon', 'id,date,id\nX,2026-02-10,Y'), /distinct header/)
  assert.throws(() => parseFeed('amazon', 'id,date\nX,2026-02-10,Y'), /count|delimiter/)
  assert.throws(() => parseFeed('amazon', 'id,date\n"X,2026-02-10'), /quotes/)
  assert.throws(() => parseFeed('amazon', '[invalid]'), /Invalid JSON/)
  const d = ledger({
    amazon: amazon(
      { id: 'P1', date, shipping: 99, status: 'Open' },
      { ...order, status: 'Custom' },
    ),
  })
  assert.equal(d.queue.length, 0)
  assert.equal(d.unverified, 1)
  assert.equal(d.spend, null)
  assert.equal(d.salesCount, 1)
})

test('the same ID can occur on different channels; repeat import replaces, not appends', () => {
  const report = amazon(
    order,
    { ...order, id: 'A', fulfillment: 'FBA', shipping: 42 },
    { ...order, id: 'B', status: 'Cancelled', shipping: 10 },
  )
  const tiktok = feed(
    'tiktok',
    { ...order, shipping: 4.5 },
    { ...order, id: 'C', fulfillment: 'Platform', shipping: 52 },
  )
  let shop = withFeed(emptyStore(), 'amazon', report)
  shop = withFeed(shop, 'tiktok', tiktok)
  shop = withFeed(shop, 'amazon', report)
  const d = ledger(shop.feeds)
  assert.deepEqual(d.counts, { Amazon: 3, Walmart: 0, TikTok: 2 })
  assert.equal(d.orders.length, 5)
  assert.equal(d.active.length, 4)
  assert.equal(d.fba, 1)
  assert.equal(d.queue.length, 2)
  assert.equal(d.sales, 160)
  assert.equal(d.spend, 4.5)
  assert.equal(d.priced.length, 1)
  assert.deepEqual(shop.selected, ['amazon', 'tiktok'])
})

test('postage by label day supersedes one order amount; unmatched and FBA charges excluded', () => {
  const feeds = {
    amazon: amazon({ ...order, shipping: 9 }, { ...order, id: 'F', fulfillment: 'FBA' }),
    walmart: feed('walmart', { ...order, shipping: 4.13 }),
    buyshipping: feed('buyshipping', label, { ...label, id: 'F' }, { ...label, id: 'missing' }),
  }
  const d = ledger(feeds)
  assert.equal(d.spend, 14.24)
  assert.equal(d.linked, 1)
  assert.equal(d.unmatched, 1)
  assert.equal(d.archived, 1)
  assert.deepEqual(
    d.days.map((x) => [x.date, x.value]),
    [
      [date, 4.13],
      [label.date, 10.11],
    ],
  )
  assert.equal(d.orders.find((o) => o.key === 'Amazon:0012').labelSource, 'Amazon Buy Shipping')
  feeds.pirateship = feed('pirateship', { ...label, channel: 'Amazon' })
  const clash = ledger(feeds)
  assert.equal(clash.conflicts, 1)
  assert.equal(clash.spend, 4.13)
  assert.equal(clash.orders.find((o) => o.key === 'Amazon:0012').shipping, null)
})

test('split labels must be individually identifiable; never invent a combined package', () => {
  assert.throws(() => feed('tiktokshipping', label, { ...label, labelId: 'B' }), /distinct labelId/)
  assert.throws(
    () => feed('tiktokshipping', { ...label, labelId: 'A' }, { ...label, labelId: 'A' }),
    /duplicate/,
  )
  const split = feed(
    'pirateship',
    ...['A', 'B'].map((labelId) => ({ ...label, labelId, channel: 'TikTok Shop' })),
  )
  const d = ledger({
    tiktok: feed('tiktok', { ...order, carrier: 'UPS', weight: 2 }),
    pirateship: split,
  })
  assert.equal(d.linked, 2)
  assert.equal(d.spend, 20.22)
  assert.equal(d.queue[0].labels, 2)
  assert.equal(d.queue[0].carrier, null)
  assert.equal(d.queue[0].weight, null)
})

test('cost review needs comparable positive postage and clears after new evidence', () => {
  const [a, b, c, d, e] = [10, 12, 14, 55, 0].map((shipping, i) => ({
    ...order,
    id: 'A' + i,
    shipping,
  }))
  assert.equal(ledger({ amazon: amazon(a, b, d, e) }).exceptions.length, 0)
  const feed = amazon(a, b, c, d, e, { ...d, id: 'other', qty: 1 })
  const view = ledger({ amazon: feed })
  assert.equal(view.pending, 1)
  assert.equal(view.exceptions[0].typical, 13)
  assert.equal(view.exceptions[0].limit, 19.5)
  assert.equal(ledger({ amazon: feed }, { 'Amazon:A3': true }).pending, 0)
  assert.equal(ledger({ amazon: feed }, {}, 14).pending, 2)
  const next = withFeed(
    { ...emptyStore(), reviewed: { 'Amazon:A3': true }, work: { finder: { quotes: { old: 12 } } } },
    'amazon',
    feed,
  )
  assert.deepEqual(next.reviewed, {})
  assert.deepEqual(next.work.finder, {})
})

test('affiliate and paid credits stay separate; missing metrics propagate', () => {
  const a = { date, creator: 'example', video: 'v1', sales: 12.85, orders: 2, commission: 1.29 }
  const b = { date, campaign: 'c1', spend: 3.2, clicks: 20, orders: 2 }
  const affiliates = feed('affiliates', a, { ...a, video: 'v2', commission: null })
  const ads = feed('ads', b, { ...b, date: '2026-02-15', clicks: null })
  const creator = activity(affiliates.rows, 'creator')[0],
    ad = activity(ads.rows, 'campaign')[0]
  assert.equal(creator.orders, 4)
  assert.equal(creator.videos.size, 2)
  assert.equal(creator.commission, null)
  assert.equal(creator.sales, 25.7)
  assert.equal(ad.spend, 6.4)
  assert.equal(ad.sales, null)
  assert.equal(ad.clicks, null)
  assert.equal(ledger({ affiliates, ads }).sales, null)
  assert.throws(() => feed('ads', b, b), /duplicate/)
  const shop = withFeed(
    {
      ...emptyStore(),
      drafts: { a: { pitch: 'draft', name: 'example', reviewed: true, from: '10', to: '20' } },
    },
    'affiliates',
    affiliates,
  )
  assert.equal(shop.drafts.a.pitch, 'draft')
  assert.equal(shop.drafts.a.reviewed, false)
  assert.equal(shop.drafts.a.to, undefined)
})

test('supply and availability reports reject invalid packs, measurements and times', () => {
  const item = {
    sku: 'S-000',
    title: 'Small carton',
    stock: 5,
    reorder: 10,
    bundle: 5,
    price: 2.12,
  }
  const open = { date, start: '12:45', end: '14:20', zone: 'America/Chicago' }
  assert.equal(feed('calendar', open).rows[0].start, '12:45')
  assert.equal(feed('supplies', item).rows[0].stock, 5)
  const [unpriced] = parseFeed('supplies', 'sku,stock,reorder,bundle\nM-5,3,20,5').rows
  assert.equal(unpriced.price, null)
  assert.equal(unpriced.stock, 3)
  assert.throws(() => feed('calendar', { ...open, zone: 'not/a/zone' }), /time zone/)
  assert.throws(() => feed('calendar', { ...open, end: '11:00' }), /end must be later/)
  assert.throws(() => feed('calendar', { ...open, start: '25:00' }), /HH:MM/)
  assert.throws(() => feed('supplies', { ...item, bundle: 0 }), /positive/)
  assert.throws(() => feed('supplies', { ...item, sku: '=SUM(A1)' }), /valid supply/)
})

test('backup restores only revalidated data, never privileges or prior approvals', () => {
  const data = withFeed(
    { ...emptyStore(), name: 'Example kits', dimensions: [2, 3, 4] },
    'amazon',
    { ...amazon(order), via: 'handoff', asOf: Date.now() - 300 },
  )
  Object.assign(data, {
    reviewed: { 'Amazon:0012': true },
    drafts: { text: 'private draft' },
    credentials: 'not persisted',
  })
  const raw = snapshot(data)
  assert.doesNotMatch(raw, /private draft|not persisted|reviewed|handoff/)
  const restored = restoreSnapshot(raw)
  assert.deepEqual(restored.feeds.amazon.rows, data.feeds.amazon.rows)
  assert.equal(restored.feeds.amazon.via, 'backup')
  assert.deepEqual(restored.reviewed, {})
  assert.deepEqual(restored.dimensions, [2, 3, 4])
  const bad = JSON.parse(raw)
  bad.feeds[0].rows[0].qty = -2
  assert.throws(() => restoreSnapshot(JSON.stringify(bad)), /qty/)
  assert.throws(() => restoreSnapshot('{"type":"other"}'), /compatible/)
})
