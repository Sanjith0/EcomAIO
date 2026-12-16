import Papa from 'papaparse'
import { sources, sourceIds } from './sources.js'
import { channelIds, labelIds, emptyStore } from './helpers.js'

// Import only explicitly supported, non-buyer fields. Source headers map to a
// single meaning. In particular, shipping-price and shipping-fee are *not*
// aliases for seller postage. Keep identifiers as strings, including leading 0s.
const aliases = {
  id: [
    'orderid',
    'amazonorderid',
    'purchaseorderid',
    'purchaseordernumber',
    'ponumber',
    'order',
    'ordernumber',
    'orderno',
  ],
  date: [
    'orderdate',
    'purchasedate',
    'createddate',
    'createdtime',
    'datecreated',
    'stat_time_day',
    'day',
  ],
  labelDate: ['labelpurchasedate', 'postagedate'],
  status: ['orderstatus', 'orderstate'],
  sku: ['sellersku', 'model', 'modelnumber', 'itemsku'],
  fulfillment: [
    'fulfillmentchannel',
    'fulfillmenttype',
    'fulfilment',
    'fulfilledby',
    'fulfilledbytype',
    'fulfilmenttype',
  ],
  qty: ['quantity', 'quantitypurchased', 'itemquantity', 'quantityordered', 'units'],
  sales: [
    'merchandisesales',
    'merchandisetotal',
    'itemprice',
    'salesusd',
    'commissionablesales',
    'attributedsales',
  ],
  shipping: [
    'labelcost',
    'postage',
    'postagecost',
    'sellerpostage',
    'labelprice',
    'shippingcost',
    'postageusd',
  ],
  labelId: ['labelnumber', 'shipmentid', 'packagenumber'],
  carrier: ['carriername', 'shippingcarrier'],
  service: ['servicename', 'shippingservice', 'mailclass'],
  channel: ['marketplace', 'saleschannel'],
  length: ['lengthin', 'insidelength', 'packedlength', 'exteriorlength'],
  width: ['widthin', 'insidewidth', 'packedwidth', 'exteriorwidth'],
  height: ['heightin', 'insideheight', 'packedheight', 'exteriorheight'],
  weight: ['weightlb', 'packedweight', 'packedweightlb', 'weightlbs'],
  currency: ['currencycode', 'salescurrency'],
  campaign: ['campaignid', 'campaignname'],
  spend: ['cost', 'adspend', 'spendusd'],
  creator: ['handle', 'creatorusername', 'creatorhandle', 'username'],
  video: ['videoid', 'videotitle', 'contentid'],
  orders: ['ordercount', 'attributedorders', 'onsiteshopping'],
  views: ['videoviews'],
  clicks: ['productclicks', 'destinationclicks'],
  commission: ['paidcommission', 'commissionusd'],
  price: ['unitprice', 'priceeach'],
  title: ['description', 'name', 'itemname'],
  stock: ['inventory', 'onhand'],
  reorder: ['target', 'targetunits', 'reorderlevel'],
  bundle: ['packsize', 'unitsperpack', 'bundlesize'],
  zone: ['timezone'],
}
const clean = (value) =>
  String(value ?? '')
    .replace(/^\uFEFF/, '')
    .trim()
const token = (value) =>
  clean(value)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
const moneyFields = new Set(['sales', 'shipping', 'commission', 'price', 'spend'])
const wholeFields = new Set(['qty', 'views', 'clicks', 'orders', 'stock', 'reorder', 'bundle'])
const physical = new Set(['length', 'width', 'height', 'weight'])
const sensitive =
  /password|passphrase|accesskey|authorization|accesstoken|refreshtoken|apikey|secretkey|appsecret|clientsecret|privatekey|bearertoken/
const fail = (message) => {
  throw new Error(message)
}
const isObject = (obj) => obj && !Array.isArray(obj) && typeof obj === 'object'
export const maxRows = 25000
export const maxBytes = 8 * 1024 * 1024
export const fileLimit = '8 MB'

function day(value) {
  const ymd = value.match(
    /^(\d{4}-\d{2}-\d{2})(?:[T ](?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)?)?$/,
  )
  const us = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  const date = ymd
    ? ymd[1]
    : us
      ? us[3] + '-' + us[1].padStart(2, '0') + '-' + us[2].padStart(2, '0')
      : null
  if (
    !date ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  )
    fail('use a valid YYYY-MM-DD date.')
  return date
}
function numeric(value, key) {
  const money = moneyFields.has(key)
  const raw = money ? value.replace(/^\$\s*/, '') : value
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(raw))
    fail(key + ' must be a non-negative number.')
  const n = Number(raw.replaceAll(',', ''))
  if (!Number.isFinite(n) || n > 9999999999) fail(key + ' is outside the supported range.')
  if (wholeFields.has(key) && !Number.isInteger(n)) fail(key + ' must be a whole number.')
  if ((key === 'qty' || key === 'bundle' || physical.has(key)) && !n)
    fail(key + ' must be positive.')
  if (physical.has(key) && n > 10000) fail('check dimensions in inches and weight in pounds.')
  if (money && /\.\d{3,}/.test(raw)) fail(key + ' must use USD with at most two decimal places.')
  return n
}
function mapped(value, map, fallback) {
  const normalized = token(value)
  for (const [target, terms] of Object.entries(map)) {
    if (terms.includes(normalized)) return target
  }
  return fallback
}
function field(key, input, id) {
  if (input != null && !['string', 'number'].includes(typeof input))
    fail(key + ' must be text or a number.')
  if (
    typeof input === 'number' &&
    ['id', 'sku', 'video', 'labelId', 'campaign'].includes(key) &&
    !Number.isSafeInteger(input)
  )
    fail('use text for identifiers to preserve every digit.')
  const raw = clean(input)
  if (!raw) return key === 'fulfillment' || key === 'status' ? 'Unknown' : null
  if (raw.length > 220 || /[\u0000-\u001f\u007f]/.test(raw))
    fail(key + ' contains unexpected text.')
  if (moneyFields.has(key) || physical.has(key) || wholeFields.has(key)) return numeric(raw, key)
  if (key === 'date' || key === 'labelDate') return day(raw)
  if (key === 'fulfillment') {
    const v = mapped(
      raw,
      {
        FBA: ['fba', 'afn', 'fulfilledbyamazon', 'amazon'],
        Merchant: [
          'seller',
          'merchant',
          'sff',
          'sellerfulfilled',
          'fulfilledbyseller',
          'mfn',
          'fbm',
          'fulfillmentbyseller',
          'fulfilledbymerchant',
          'merchantfulfilled',
        ],
        Platform: [
          'platform',
          'tiktok',
          'fulfillmentbytiktok',
          'fulfilledbytiktok',
          'fbt',
          'wfs',
          'wfsfulfilled',
          'walmart',
          'fulfilledbywalmart',
          'walmartfulfilled',
        ],
      },
      'Unknown',
    )
    if (v === 'FBA' && id !== 'amazon') fail('FBA is only valid for Amazon orders.')
    return v
  }
  if (key === 'status')
    return mapped(
      raw,
      {
        Open: [
          'open',
          'awaitingshipment',
          'created',
          'acknowledged',
          'topack',
          'unshipped',
          'readytoship',
        ],
        Packed: ['packed', 'awaitingcollection', 'readyfordropoff'],
        Shipped: ['shipped', 'delivered', 'completed', 'intransit', 'fulfilled'],
        Cancelled: ['canceled', 'cancelled', 'refunded', 'voided'],
      },
      'Unknown',
    )
  if (key === 'channel') {
    const channel = mapped(raw, {
      Amazon: ['amazon', 'amazoncom'],
      Walmart: ['walmart', 'walmartseller', 'walmartcom'],
      TikTok: ['tiktok', 'tiktokshop'],
    })
    if (!channel) fail('choose Amazon, Walmart or TikTok for channel.')
    return channel
  }
  if (key === 'carrier')
    return mapped(
      raw,
      {
        UPS: ['ups', 'unitedparcelservice'],
        USPS: ['usps', 'unitedstatespostalservice'],
        FedEx: ['fedex', 'federalexpress'],
      },
      raw,
    )
  if (key === 'sku' && id === 'supplies' && !/^[a-z0-9][a-z0-9.-]{0,59}$/i.test(raw))
    fail('use a valid supply model number.')
  if ((key === 'start' || key === 'end') && !/^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/.test(raw))
    fail('use HH:MM in 24-hour time.')
  if (key === 'zone') {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: raw })
    } catch {
      fail('use a valid time zone, such as America/Chicago.')
    }
  }
  return raw
}

function mapping(headers, spec) {
  const match = Object.create(null)
  const fields = [...spec.columns, 'currency']
  const priority = Object.create(null)
  for (const header of headers) {
    const name = token(header)
    if (sensitive.test(name))
      fail('Remove credential fields from this file. Never import passwords or keys.')
    let key = fields.find((k) => token(k) === name)
    if (
      !key &&
      spec.kind === 'label' &&
      ['labeldate', 'datepurchased', 'labelpurchasedate', 'shipdate', 'shipmentdate'].includes(name)
    )
      key = 'date'
    if (!key) key = fields.find((k) => aliases[k]?.some((alias) => token(alias) === name))
    if (!key) continue
    const rank = token(key) === name ? 2 : 1
    if (priority[key] === rank)
      fail('Multiple columns map to ' + key + '. Keep only the intended column.')
    if (!priority[key] || rank > priority[key]) {
      match[key] = header
      priority[key] = rank
    }
  }
  return match
}
function identity(id, row) {
  switch (sources[id].kind) {
    case 'order':
      return row.id
    case 'label':
      return JSON.stringify([row.channel, row.id, row.labelId])
    case 'calendar':
      return JSON.stringify([row.date, row.start, row.end, row.zone])
    case 'ads':
      return JSON.stringify([row.date, row.campaign])
    case 'affiliates':
      return JSON.stringify([row.date, row.creator, row.video])
    case 'supplies':
      return row.sku
  }
}

export function validateFeed(id, raw, { allowEmpty = false } = {}) {
  if (!sourceIds.includes(id)) fail('Choose a supported data source.')
  if (!Array.isArray(raw) || (!allowEmpty && !raw.length))
    fail('No data rows found. Include a header and at least one row.')
  if (raw.length > maxRows) fail('Split the report into fewer than 25,001 rows per source.')
  const spec = sources[id]
  const seen = new Set(),
    shapes = new Map(),
    labels = new Map()
  const rows = raw.map((item, i) => {
    try {
      if (!isObject(item)) fail('expected a row of named fields.')
      const headers = Object.keys(item)
      if (headers.length > 180) fail('too many columns. Use the provided layout.')
      const signature = JSON.stringify(headers)
      if (!shapes.has(signature)) shapes.set(signature, mapping(headers, spec))
      const map = shapes.get(signature)
      const cur = map.currency ? clean(item[map.currency]) : ''
      if (cur && cur.toUpperCase() !== 'USD')
        fail('only USD is supported. Convert the report before importing.')
      const row = Object.fromEntries(
        spec.columns.map((k) => [k, field(k, map[k] == null ? null : item[map[k]], id)]),
      )
      for (const key of spec.required)
        if (row[key] == null) fail('missing ' + key + '. Check the column name and value.')
      if (spec.kind === 'order') row.channel = channelIds[id]
      if (spec.kind === 'label') {
        row.channel = labelIds[id] ?? row.channel
        const group = JSON.stringify([row.channel, row.id])
        if (labels.has(group) && (!labels.get(group) || !row.labelId))
          fail('use distinct labelId values for all packages in a split order.')
        labels.set(group, row.labelId)
      }
      const sizes = ['length', 'width', 'height'].filter((key) => row[key] != null).length
      if (sizes && sizes !== 3) fail('enter length, width and height together, or omit all three.')
      if (id === 'calendar' && row.end <= row.start) fail('end must be later than start.')
      const key = identity(id, row)
      if (seen.has(key))
        fail(
          'duplicate record. Combine line items into one row per order or remove duplicate rows.',
        )
      seen.add(key)
      return row
    } catch (e) {
      fail('Data row ' + (i + 1) + ': ' + e.message)
    }
  })
  // Limit normalized data too: omitted optional fields become explicit nulls.
  if (new TextEncoder().encode(JSON.stringify(rows)).length > maxBytes - 256)
    fail('Split the report into smaller date ranges. Its normalized rows exceed ' + fileLimit + '.')
  return { source: id, rows }
}

export function parseFeed(id, text) {
  if (
    typeof text !== 'string' ||
    text.length > maxBytes ||
    new TextEncoder().encode(text).length > maxBytes
  )
    fail('Choose a report smaller than ' + fileLimit + '.')
  const body = clean(text)
  if (/^[\[{]/.test(body)) {
    let data
    try {
      data = JSON.parse(body)
    } catch {
      fail('Invalid JSON. Choose the original report or use the CSV layout.')
    }
    if (data?.source != null && data.source !== id)
      fail('This report belongs to another source. Choose its matching connection.')
    return validateFeed(id, Array.isArray(data) ? data : data?.rows)
  }
  if (body.includes('\0') || body.startsWith('PK\u0003'))
    fail('Save the sheet as a UTF-8 CSV or TSV first.')
  const parsed = Papa.parse(body, { skipEmptyLines: 'greedy', delimitersToGuess: [',', '\t', ';'] })
  if (parsed.errors.length)
    fail('Check the delimiter and quotes. Use a UTF-8 CSV or tab-separated file.')
  const [headers, ...lines] = parsed.data
  if (
    !headers?.length ||
    headers.some((h) => !token(h)) ||
    new Set(headers.map(token)).size !== headers.length
  )
    fail('Each column needs a distinct header. Remove empty or duplicate columns.')
  return validateFeed(
    id,
    lines.map((line, i) => {
      if (line.length !== headers.length)
        fail('Data row ' + (i + 1) + ': column count does not match the header.')
      return Object.fromEntries(headers.map((h, j) => [h, line[j]]))
    }),
  )
}

// Backups are data, not authentication or approval records. Never hydrate a
// saved object directly into application state or restore a previous decision.
const version = 'commerce.seller.v1'
export function snapshot(shop) {
  return JSON.stringify({
    type: version,
    name: shop.name,
    selected: shop.selected,
    dimensions: shop.dimensions,
    feeds: Object.entries(shop.feeds).map(([source, f]) => ({
      source,
      rows: f.rows,
      asOf: f.asOf,
    })),
  })
}
export function restoreSnapshot(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    fail('Not a valid store backup. Use an unmodified JSON backup from this app.')
  }
  const shop = emptyStore()
  if (
    !data ||
    data.type !== version ||
    typeof data.name !== 'string' ||
    data.name.length > 75 ||
    !Array.isArray(data.selected) ||
    !data.selected.every((id) => sourceIds.includes(id)) ||
    !Array.isArray(data.feeds) ||
    data.feeds.length > sourceIds.length
  )
    fail('This is not a compatible store backup.')
  shop.name = data.name.trim()
  shop.selected = [...new Set(data.selected)]
  if (data.dimensions != null) {
    if (
      !Array.isArray(data.dimensions) ||
      data.dimensions.length !== 3 ||
      !data.dimensions.every((n) => Number.isFinite(n) && n > 0 && n <= 10000)
    )
      fail('Check the saved item dimensions.')
    shop.dimensions = data.dimensions
  }
  for (const f of data.feeds) {
    const feed = validateFeed(f?.source, f?.rows, { allowEmpty: true })
    if (shop.feeds[feed.source]) fail('Duplicate report in backup.')
    const asOf = Number.isFinite(f.asOf) && f.asOf > 0 && f.asOf <= Date.now() ? f.asOf : null
    shop.feeds[feed.source] = { ...feed, via: 'backup', asOf }
    if (!shop.selected.includes(feed.source)) shop.selected.push(feed.source)
  }
  return shop
}
