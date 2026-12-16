import { channelIds, labelIds } from './helpers.js'

const orders = {
  group: 'Orders',
  kind: 'order',
  required: ['id', 'date'],
  columns: [
    'id',
    'date',
    'fulfillment',
    'status',
    'qty',
    'sku',
    'sales',
    'shipping',
    'carrier',
    'service',
    'length',
    'width',
    'height',
    'weight',
    'labelDate',
  ],
  units: 'orders',
}
const labels = {
  group: 'Shipping',
  kind: 'label',
  required: ['id', 'date', 'shipping'],
  columns: [
    'id',
    'date',
    'shipping',
    'carrier',
    'service',
    'labelId',
    'length',
    'width',
    'height',
    'weight',
  ],
  units: 'labels',
}
export const sources = {
  amazon: {
    ...orders,
    name: 'Amazon',
    brand: 'Amazon',
    route: 'Seller Central or SP-API',
    about:
      'Separate FBA from merchant orders. Buy Shipping postage comes from a separate label report.',
    request:
      'Read my US Amazon orders with the Selling Partner API or my existing 3Dsellers account. Keep FBA separate from merchant orders.',
    url: 'https://developer-docs.amazon.com/sp-api/docs/connecting-to-the-selling-partner-api',
    link: 'SP-API access',
  },
  walmart: {
    ...orders,
    name: 'Walmart Seller',
    brand: 'Walmart',
    route: 'Marketplace orders',
    about: 'Use purchase order IDs. Walmart-fulfilled orders stay out of your packing queue.',
    request:
      'Read my US Walmart Marketplace orders using my seller connection or my existing 3Dsellers account. Separate Walmart fulfillment from seller fulfillment.',
    url: 'https://developer.walmart.com/global-marketplace/reference/getallorders',
    link: 'Orders API',
  },
  tiktok: {
    ...orders,
    name: 'TikTok Shop',
    brand: 'TikTok',
    route: 'Shop orders',
    about:
      'Authorize Shop separately from Ads. TikTok Shipping identifies a label program, not the fulfillment method.',
    request:
      'Read my TikTok Shop orders with my authorized Shop app. Keep platform fulfillment separate and do not treat buyer-paid shipping as label spend.',
  },
  buyshipping: {
    ...labels,
    name: 'Amazon Buy Shipping',
    brand: 'Amazon',
    route: 'Label report',
    about:
      'Match purchased label charges by Amazon order ID. Do not include FBA fees or buyer-paid shipping.',
  },
  tiktokshipping: {
    ...labels,
    name: 'TikTok Shipping',
    brand: 'TikTok',
    route: 'Label report',
    about:
      'Use settled seller label costs and the original Shop order IDs. Do not use the shipping fee charged to the buyer.',
  },
  pirateship: {
    ...labels,
    name: 'Pirate Ship',
    route: 'Shipment export',
    columns: ['channel', ...labels.columns],
    required: ['channel', ...labels.required],
    about:
      'Export the Shipments grid and map each order to Amazon, Walmart or TikTok. Include a unique label ID for split orders.',
    url: 'https://support.pirateship.com/en/articles/4143612-can-i-export-a-report-of-my-shipment-history',
    link: 'Export instructions',
  },
  supplies: {
    name: 'Uline',
    route: 'Inventory & price list',
    group: 'Fulfillment',
    kind: 'supplies',
    units: 'items',
    about:
      'Use target stock in units. Add inside dimensions for box fit and unit prices in USD for a subtotal. Review quantities before using Quick Order.',
    required: ['sku', 'stock', 'reorder', 'bundle'],
    columns: ['sku', 'title', 'stock', 'reorder', 'bundle', 'price', 'length', 'width', 'height'],
    url: 'https://www.uline.com/Ordering/QuickOrder',
    link: 'Catalog Quick Order',
  },
  calendar: {
    name: 'Google Calendar',
    route: 'Availability only',
    group: 'Fulfillment',
    kind: 'calendar',
    units: 'windows',
    request:
      'Use my connected Google Calendar to check free/busy only. Ask me which date, time zone and working hours to use before reading. Return only my open time windows; no event details or attendees.',
    about:
      'Check open times through your Teammate. Compare with your dispatch draft before importing any calendar file.',
    required: ['date', 'start', 'end', 'zone'],
    columns: ['date', 'start', 'end', 'zone'],
  },
  affiliates: {
    name: 'TikTok affiliates',
    route: 'Creator performance',
    brand: 'TikTok',
    group: 'Growth',
    kind: 'affiliates',
    units: 'video results',
    about:
      'One row per creator, video and day. Use settled commissionable sales and paid commission in USD, not a rate.',
    request:
      'Read my settled TikTok Shop direct affiliate video results. Group by date, creator and video. Omit buyer and contact details.',
    required: ['date', 'creator', 'video', 'orders', 'sales'],
    columns: ['date', 'creator', 'video', 'views', 'clicks', 'orders', 'sales', 'commission'],
  },
  ads: {
    name: 'TikTok Ads',
    route: 'Campaign reporting',
    brand: 'TikTok',
    group: 'Growth',
    kind: 'ads',
    units: 'campaign results',
    about:
      'One row per campaign and day. Keep attributed orders separate from affiliate sales to avoid counting an order twice.',
    request:
      'Use my TikTok Ads reporting connection to read daily campaign spend, clicks, Shop orders and attributed merchandise sales where available. Do not create or change campaigns or audiences.',
    required: ['date', 'campaign', 'spend'],
    columns: ['date', 'campaign', 'spend', 'clicks', 'orders', 'sales'],
  },
}
export const sourceIds = Object.keys(sources)
export const stores = Object.keys(channelIds)
export const labelSources = Object.keys(labelIds)

// Accept only public catalog keys from a recipient build. No credential,
// account identity or imported row is part of the frontend configuration.
export function setupSelection(input) {
  const names = String(input ?? '')
    .split(',')
    .map((s) => s.trim())
  return sourceIds.filter((id) => names.includes(id))
}

export function requirements(id) {
  const spec = sources[id]
  if (spec.kind === 'order')
    return 'One row per order. Use Merchant, FBA (Amazon only), Platform or Unknown. Status: Open, Packed, Shipped, Cancelled or Unknown. Use seller-paid postage only. Enter packed exterior dimensions in inches and weight in lb.'
  if (spec.kind === 'label')
    return 'One row per purchased label, with purchase date and seller cost. Use net, non-refunded costs. Match order IDs exactly. For multiple labels, include a different labelId for each one.'
  if (id === 'supplies')
    return 'One row per model. Stock and reorder are on-hand and target units. Bundle is units per pack. Use interior dimensions in inches for cartons; omit dimensions for other supplies.'
  if (id === 'calendar')
    return 'Use one row per open interval with 24-hour times (HH:MM) and a time zone, e.g. America/Chicago. Split overnight windows at midnight.'
  return 'Use a consistent attribution window across rows. Unknown metrics stay blank, not zero.'
}
