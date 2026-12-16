import { packTrips, presets } from './cargo.js'

// Everything except the linked catalog, locations, and published SAE capacities
// is a deterministic fixture. Calendar days use UTC to keep the same demo date.
export const money = (n, decimals = 2) =>
  Number(n).toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
export const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100
export const sum = (items, fn) => round(items.reduce((t, x) => t + fn(x), 0))
export const num = (n) => n.toLocaleString('en-US')
export const units = (n, singular) => num(n) + ' ' + singular + (n === 1 ? '' : 's')
export const vol = (dims) => dims.reduce((v, x) => v * x, 1)
export const dimsText = (dims) => dims.join(' × ') + ' in'
export function dateLabel(offset = 0, opts = {}) {
  return new Date(Date.UTC(2026, 11, 15 + offset)).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
    ...opts,
  })
}
export const arrives = (days) => dateLabel(days > 3 ? days + 2 : days, { weekday: 'short' })
export const clock = (n) =>
  (Math.floor(n / 60) % 12 || 12) +
  ':' +
  String(n % 60).padStart(2, '0') +
  (n % 1440 >= 720 ? ' PM' : ' AM') +
  (n >= 1440 ? ' +' + Math.floor(n / 1440) + 'd' : '')
export const names = { Amazon: 'Amazon', Walmart: 'Walmart', TikTok: 'TikTok Shop' }
export const channels = Object.keys(names)
export const products = [
  { name: 'Trail Cooler', price: 79, sku: 'TC-Olive' },
  { name: 'Camp Quilt', price: 99, sku: 'CQ-Rust' },
  { name: 'Camp Cook Set', price: 59, sku: 'CK-Sand' },
  { name: 'Trail Lantern', price: 39, sku: 'TL-Pine' },
]
export const creators = [
  {
    name: 'Maya Brooks',
    handle: '@mayapacks',
    title: 'Lunch for two on the trail',
    views: 28400,
    clicks: 600,
    format:
      'Maya packs two lunches, then opens the cooler at the summit. The reveal answers a practical question: will a second meal fit?',
  },
  {
    name: 'Theo Martin',
    handle: '@theomakescamp',
    title: 'My car camping sleep kit',
    views: 32100,
    clicks: 540,
    format:
      'Theo shows his sleep kit in the back of a hatchback. A follow-up could compare the packed quilt with a full-size sleeping bag.',
  },
  {
    name: 'Lina Chen',
    handle: '@linaoutside',
    title: 'Lakeside coffee for one',
    views: 17900,
    clicks: 425,
    format:
      'Lina makes coffee with one compact pot. Her audience sees the full process, from opening the kit to cleaning it.',
  },
  {
    name: 'Jordan Lane',
    handle: '@jordanatdusk',
    title: 'Setting up camp at sunset',
    views: 12600,
    clicks: 320,
    format:
      'Jordan lights a tent after sunset. A side-by-side shot outdoors could show the reach of the beam before the product appears.',
  },
]
export const campaigns = ['Weekend hikes', 'Cold nights', 'Camp kitchen', 'After sunset']
// One ledger across commerce, affiliate and ad views. Each character is a
// TikTok Shop order, newest first: cooler, quilt, cook set or lantern.
// A conversion can have both credit types, but never adds a second sale.
const shopWeek = [
  ['LCCCSQQCLLCCQQLQSCC', [7, 4, 2, 2], [7, 5, 2, 2]],
  ['CCCQSQSLSCSCSCQLQC', [7, 3, 4, 2], [6, 3, 2, 1]],
  ['SCCCLLQCQCSSCCSQ', [6, 3, 4, 1], [6, 3, 3, 1]],
  ['SQCQCLQCCCSCQSCSCCSQLL', [9, 5, 5, 2], [8, 4, 4, 3]],
  ['CQSQSLCQCCQSCLCCS', [6, 4, 4, 2], [6, 4, 3, 2]],
  ['LQCCCQCQLCQSCSSQSCSC', [7, 5, 5, 2], [6, 3, 2, 2]],
  ['LQCCSCSCQQCCCLS', [6, 3, 3, 1], [4, 3, 2, 1]],
]
function attachAttribution(day, list) {
  if (!shopWeek[day]) return
  const [mix, organic, paid] = shopWeek[day]
  const sales = list.filter((o) => o.channel === 'TikTok')
  sales.forEach((o, i) => {
    const sku = 'CQSL'.indexOf(mix[i])
    o.product = sku
    o.items = products[sku]
    o.sales = o.qty * o.items.price
  })
  products.forEach((_, sku) => {
    const items = sales.filter((o) => o.product === sku).sort((a, b) => a.qty - b.qty)
    items.forEach((o, i) => {
      if (i < organic[sku]) o.affiliate = sku
      if (i < paid[sku]) {
        o.campaign = sku
        o.discount = day === 0 && sku === 1 && i === 0 ? 6 : 0
      }
    })
  })
}
export const item = [15, 12, 10]
// Quote the nominal outside size; allow another 1/8 in per axis for loading.
export const outsideOf = (inside) => inside.map((d, i) => d + (i === 2 ? 0.625 : 0.375))
const cargoSize = (outside) => outside.map((d) => d + 0.125)

// Shared by the finder and reserved made-to-fit cartons. Material and tare
// use the six inside faces, not the outside volume used to price a label.
export function fabricatedCarton(inside, grid) {
  const [l, w, h] = inside
  const area = 2 * (l * w + l * h + w * h)
  const outside = outsideOf(inside)
  const box = {
    id: (grid ? 'exact:' : 'custom:') + inside.join('x'),
    inside: [...inside],
    outside,
    ext: cargoSize(outside),
    area,
    price: round(0.45 + 0.0018 * area),
    tare: round(0.0012 * area),
  }
  if (!grid) return box
  const units = vol(grid)
  return {
    ...box,
    units,
    grid: [...grid],
    orient: [...item],
    capacity: units,
    capacityGrid: [...grid],
  }
}

export const heldId = '10482'
const stack = [1, 1, 2]
export const heldBox = fabricatedCarton(
  item.map((d, i) => d * stack[i]),
  stack,
)
const uline = 'https://www.uline.com/Product/Detail/'
// Interior is used for product fit. Outside is nominal catalog size plus
// 1/8" per dimension for planning tolerance, never the interior as cargo size.
export const boxes = [
  {
    id: 'S-4151',
    title: 'Single carton',
    inside: [16, 14, 12],
    orient: [15, 12, 10],
    units: 1,
    bundle: 25,
    tare: 1.44,
    tier: [
      [25, 2.75],
      [100, 2.45],
      [250, 2.23],
      [500, 2.07],
      [1000, 1.92],
    ],
  },
  {
    id: 'S-19050',
    title: 'Double carton',
    inside: [22, 16, 14],
    orient: [10, 15, 12],
    units: 2,
    bundle: 20,
    tare: 2.1,
    tier: [
      [20, 3.77],
      [100, 3.53],
      [240, 3.35],
      [500, 3.1],
      [1000, 2.88],
    ],
  },
  {
    id: 'S-16777',
    title: 'Triple carton',
    inside: [32, 16, 16],
    orient: [10, 15, 12],
    units: 3,
    bundle: 15,
    tare: 2.7,
    tier: [
      [15, 5.26],
      [90, 4.88],
      [240, 4.57],
      [495, 4.2],
      [990, 3.95],
    ],
  },
  {
    id: 'S-12596',
    title: 'Tall carton',
    inside: [14, 14, 48],
    orient: [12, 10, 15],
    units: 3,
    bundle: 10,
    tare: 3.2,
    tier: [
      [10, 5.67],
      [100, 5.3],
      [250, 5.05],
      [500, 4.7],
      [1000, 4.49],
    ],
  },
].map((b, k) => ({
  ...b,
  outside: outsideOf(b.inside),
  ext: cargoSize(outsideOf(b.inside)),
  url:
    uline +
    b.id +
    '/Corrugated-Boxes-200-Test/' +
    b.inside.join('-x-') +
    (k === 2 ? '-Long' : k === 3 ? '-Tall' : '') +
    '-Corrugated-Boxes',
}))
export const supplies = [
  ...boxes,
  {
    id: 'S-8511',
    title: 'Kraft void fill',
    unit: 'roll',
    desc: '12 in × 1,200 ft',
    bundle: 1,
    tier: [
      [1, 27],
      [3, 26],
      [6, 25],
      [10, 24],
      [20, 22],
    ],
    url: uline + 'S-8511/Kraft-Paper/30-lb-Kraft-Paper-Roll-12-x-1200',
  },
  {
    id: 'S-2789',
    title: 'Clear packing tape',
    unit: 'roll',
    desc: '2 in × 110 yd',
    bundle: 36,
    tier: [
      [36, 6.6],
      [72, 5.5],
      [144, 4.7],
      [360, 3.85],
    ],
    url: uline + 'S-2789/Carton-Sealing-Tape/Uline-Economy-Tape-25-Mil-2-x-110-yds-Clear',
  },
]
export const priceEach = (product, qty) =>
  product.tier.filter(([min]) => min <= qty).at(-1)?.[1] || product.tier[0][1]
export const boxFor = (n) => boxes[n - 1]
export const cartonForOrder = (o) => (o.id === heldId ? heldBox : boxFor(o.qty))
export const unitWeight = 3
export const weightFor = (box, unitLb = unitWeight) => round(box.units * unitLb + box.tare)
export const freight = [
  { carrier: 'UPS', service: 'Ground', days: 3, divisor: 139, base: 5.7, increment: 0.49 },
  { carrier: 'FedEx', service: 'Ground', days: 3, divisor: 139, base: 7.36, increment: 0.52 },
  {
    carrier: 'USPS',
    service: 'Ground Advantage',
    days: 4,
    divisor: 166,
    base: 5.1,
    increment: 0.72,
  },
  { carrier: 'FedEx', service: '2Day', days: 2, divisor: 139, base: 15.84, increment: 1.12 },
]
export const destinations = [
  { name: 'Denver, CO', factor: 1, days: 0 },
  { name: 'Austin, TX', factor: 0.75, days: -1 },
  { name: 'Portland, OR', factor: 1.24, days: 1 },
  { name: 'Nashville, TN', factor: 0.93, days: 0 },
  { name: 'Chicago, IL', factor: 1.05, days: 0 },
  { name: 'Phoenix, AZ', factor: 1.11, days: 1 },
  { name: 'Tulsa, OK', factor: 0.76, days: -1 },
  { name: 'Orlando, FL', factor: 1.14, days: 1 },
  { name: 'San Diego, CA', factor: 1.27, days: 1 },
  { name: 'Boulder, CO', factor: 1, days: 0 },
  { name: 'Houston, TX', factor: 0.8, days: -1 },
  { name: 'Boston, MA', factor: 1.33, days: 1 },
]
// Fictional comparison rules only. Rows follow freight indices, not price rank.
export const sizeLimits = [22, 30, 45]
export const sizeFees = [
  [5, 10, 18],
  [1.5, 8.75, 18],
  [4.5, 10, 18],
  [6, 12, 20],
]
export function sizeBand(box, index) {
  const edge = Math.max(...box.outside)
  const band = sizeLimits.findLastIndex((limit) => edge > limit)
  return { edge, limit: sizeLimits[band] ?? 0, fee: band < 0 ? 0 : sizeFees[index][band] }
}

// Only DIM volume uses the stepped dimensions. Fit, length fees and loading
// always use the physical carton, never its rounded billing envelope.
export const dimensionSteps = [2, 4, 3]
function roundedEdges(box) {
  return box.outside
    .map((length, axis) => ({ length, axis }))
    .sort((a, b) => b.length - a.length)
    .map(({ length, axis }, i) => ({
      axis,
      billed: Math.ceil(length / dimensionSteps[i]) * dimensionSteps[i],
    }))
}
export function ratedDimensions(box, stepped = false) {
  if (!stepped) return box.outside
  return roundedEdges(box).map(({ billed }) => billed)
}

// Put the rounded lengths back onto their physical axes for the 3D overlay.
export function billingEnvelope(box) {
  const extent = []
  for (const { axis, billed } of roundedEdges(box)) extent[axis] = billed
  return extent
}

function postageCents(index, weight, lane) {
  const f = freight[index]
  const discount = index === 2 && weight <= 19 ? 0.84 : index === 1 && lane.factor <= 0.8 ? 0.83 : 1
  return Math.round(
    ((f.base + weight * f.increment) * lane.factor * discount + Number.EPSILON) * 100,
  )
}

// Previously booked labels keep the original tariff and actual dimensions.
function historicalQuote(box, index, dest) {
  const weight = Math.ceil(Math.max(weightFor(box), vol(box.outside) / freight[index].divisor))
  return (
    postageCents(index, weight, destinations[dest]) / 100 + (Math.max(...box.outside) > 45 ? 18 : 0)
  )
}

export function buildRates(cartons, lb = unitWeight, dest = 0, stepped = false) {
  const lane = destinations[dest]
  const parcels = cartons.map((box) => ({
    box,
    weight: weightFor(box, lb),
    volume: vol(ratedDimensions(box, stepped)),
  }))
  return freight
    .map((f, index) => {
      let baseCents = 0,
        feeCents = 0
      const billable = parcels.map(({ box, weight, volume }) => {
        const billed = Math.ceil(Math.max(weight, volume / f.divisor))
        baseCents += postageCents(index, billed, lane)
        feeCents += Math.round(sizeBand(box, index).fee * 100)
        return billed
      })
      return {
        ...f,
        index,
        billable,
        quote: (baseCents + feeCents) / 100,
        oversize: feeCents / 100,
        days: index === 3 ? 2 : Math.max(1, f.days + lane.days),
      }
    })
    .sort((a, b) => a.quote - b.quote || a.days - b.days)
}
export const sampleRates = buildRates([heldBox])
export const rateById = (i) => sampleRates.find((r) => r.index === i)
export const original = rateById(3)
export const best = sampleRates[0]
export const historyQuotes = [19.45, 21.7, 20.8, 19.95, 21, 22.38, 22.44]
export const typical = [...historyQuotes].sort((a, b) => a - b)[3]
export const outlier = round((original.quote / typical - 1) * 100)
export const boxPlans = (n) => {
  const out = []
  function walk(left, max, path) {
    if (left === 0) {
      out.push(path)
      return
    }
    for (let i = Math.min(left, max); i > 0; i--) walk(left - i, i, [...path, boxFor(i)])
  }
  walk(n, 3, [])
  if (n === 3) out.splice(1, 0, [boxes[3]])
  return out
}
export const packingOptions = (n, lb = unitWeight, dest = 0, stepped = false) =>
  boxPlans(n)
    .map((cartons) => {
      const rates = buildRates(cartons, lb, dest, stepped)
      const materials = sum(cartons, (b) => priceEach(b, b.bundle))
      const volume = sum(cartons, (b) => vol(b.inside))
      const fill = Math.round(((n * vol(item)) / volume) * 100)
      const total = round(rates[0].quote + materials)
      return { cartons, rates, materials, fill, total, volume }
    })
    .sort((a, b) => a.total - b.total)

export const stores = {
  Amazon: { detail: 'Amazon Buy Shipping', url: 'https://sell.amazon.com/blog/fba-vs-fbm' },
  Walmart: {
    detail: 'Pirate Ship',
    url: 'https://support.pirateship.com/en/articles/5594479-why-isn-t-the-carrier-i-want-to-use-available-for-my-shipment',
  },
  TikTok: {
    detail: 'TikTok Shipping',
    url: 'https://seller-us.tiktok.com/university/essay?knowledge_id=1830506744514347&lang=en',
  },
}
export const sourceLabel = (o) =>
  o.fba
    ? 'Fulfilled by Amazon'
    : o.channel === 'Walmart' && o.carrier === 'FedEx'
      ? 'FedEx direct'
      : stores[o.channel].detail
const kinds = [
  'Amazon',
  'TikTok',
  'Walmart',
  'Amazon',
  'TikTok',
  'Walmart',
  'TikTok',
  'Amazon',
  'Walmart',
  'TikTok',
  'Amazon',
  'TikTok',
  'Walmart',
  'Amazon',
]
const places = [0, 4, 2, 7, 1, 9, 3, 5, 11, 6, 10, 8]
const salesCount = [
  84, 74, 79, 94, 82, 87, 66, 71, 78, 62, 73, 86, 65, 72, 55, 58, 71, 79, 64, 70, 61, 53, 57, 68,
  54, 51, 65, 61, 49, 52, 55, 46, 61, 51, 54, 48, 44, 50, 47, 61, 55, 40, 43, 47, 56, 52, 45, 58,
  48, 41, 45, 39, 53, 43, 51, 40, 44, 38, 57, 45,
]
const localCount = [
  53, 50, 45, 62, 49, 54, 41, 47, 53, 38, 42, 51, 35, 42, 31, 36, 47, 53, 41, 44, 36, 33, 39, 45,
  33, 34, 39, 35, 30, 31, 34, 29, 37, 30, 34, 31, 25, 30, 28, 39, 33, 24, 25, 31, 36, 34, 26, 37,
  30, 27, 29, 24, 33, 26, 33, 24, 27, 25, 38, 29,
]
const carrierLoop = ['UPS', 'USPS', 'FedEx', 'USPS', 'UPS']
const ratesIndex = { UPS: 0, FedEx: 1, USPS: 2 }
function generateDay(day) {
  const m = localCount[day],
    size = salesCount[day]
  let merchant = 0
  const list = []
  for (let i = 0; i < size; i++) {
    const special = i === 0 && day === 0
    const fba =
      i > 0 && Math.floor(((i + 1) * (size - m)) / size) > Math.floor((i * (size - m)) / size)
    const rank = !fba ? merchant++ : -1
    const slot = rank - 1
    const channel = fba ? 'Amazon' : kinds[(rank + day * 3) % kinds.length]
    const product = special ? 0 : (i * 7 + day + Math.floor(i / 5)) % 4
    const dest = places[(i + day * 5) % places.length]
    const carrier = fba ? 'FBA' : special ? original.carrier : carrierLoop[(slot + 5 + day) % 5]
    const qty = special
      ? heldBox.units
      : day === 0 && slot >= 0 && slot < 28
        ? slot === 0
          ? 1
          : slot % 12 === 0
            ? 3
            : slot % 4 === 0
              ? 2
              : 1
        : (i + day * 5) % 17 === 0
          ? 3
          : (i + day * 7) % 7 === 0
            ? 2
            : 1
    const id = String(Number(heldId) - day * 100 - i)
    const stage = fba
      ? 'FBA'
      : special
        ? 'On hold'
        : day > 3
          ? 'Delivered'
          : day > 0 || rank > 28
            ? 'In transit'
            : rank <= 18
              ? 'To pack'
              : 'Packed'
    const cost = fba
      ? 0
      : special
        ? original.quote
        : historicalQuote(boxFor(qty), ratesIndex[carrier], dest)
    const service = fba
      ? 'Amazon logistics'
      : special
        ? original.service
        : freight[ratesIndex[carrier]].service
    const order = {
      id,
      channel,
      product,
      qty,
      items: products[product],
      sales: qty * products[product].price,
      stage,
      day,
      fba,
      carrier,
      service,
      cost,
      dest,
      city: destinations[dest].name,
      special,
    }
    list.push(order)
  }
  attachAttribution(day, list)
  return list
}
export const archives = salesCount.map((_, i) => generateDay(i))
export const videoStats = creators.map((creator, id) => {
  const receipts = archives
    .slice(0, 7)
    .flat()
    .filter((o) => o.affiliate === id)
  const orders = receipts.length
  const conversion = orders / creator.clicks
  return {
    ...creator,
    id,
    product: products[id].name,
    orders,
    conversion,
    receipts,
    gmv: sum(receipts, (o) => o.sales),
    qualifies: orders >= 40 && conversion >= 0.06,
  }
})
// Paid media spend and clicks are fixtures. Orders and sales are derived from
// the same receipts available in Orders, not a second analytics dataset.
export const adDays = [
  [
    [88, 151],
    [73, 103],
    [43, 76],
    [30, 54],
  ],
  [
    [99, 175],
    [82, 130],
    [49, 83],
    [36, 57],
  ],
  [
    [123, 229],
    [94, 144],
    [58, 107],
    [42, 74],
  ],
  [
    [167, 315],
    [124, 212],
    [83, 158],
    [54, 100],
  ],
  [
    [154, 271],
    [112, 201],
    [68, 124],
    [45, 80],
  ],
  [
    [118, 217],
    [87, 147],
    [51, 92],
    [40, 75],
  ],
  [
    [138, 252],
    [112, 184],
    [71, 138],
    [38, 73],
  ],
].map((values, index) => {
  const ledger = archives[6 - index]
  const rows = values.map(([spend, clicks], id) => {
    const receipts = ledger.filter((o) => o.campaign === id)
    return {
      id,
      spend,
      clicks,
      orders: receipts.length,
      sales: sum(receipts, (o) => o.sales - o.discount),
      receipts,
    }
  })
  const adSpend = sum(rows, (r) => r.spend),
    attributedSales = sum(rows, (r) => r.sales)
  return {
    day: index + 9,
    rows,
    stats: {
      adSpend,
      roas: attributedSales / adSpend,
      attributedOrders: sum(rows, (r) => r.orders),
      attributedSales,
    },
  }
})
export function todaysOrders(s) {
  return archives[0].map((o) => {
    if (o.special && s.rate != null) {
      const { quote, carrier, service } = rateById(s.rate)
      return { ...o, carrier, service, cost: quote, stage: s.packed[o.id] ? 'Packed' : 'To pack' }
    }
    if ((o.stage === 'To pack' || o.stage === 'Packed') && s.packed[o.id] != null)
      return { ...o, stage: s.packed[o.id] ? 'Packed' : 'To pack' }
    return o
  })
}
export const confirmed = (o) => !o.fba && o.stage !== 'On hold'
export const ready = (o) => ['To pack', 'Packed'].includes(o.stage)
export function stats(orders) {
  const booked = orders.filter(confirmed)
  const spend = sum(booked, (r) => r.cost)
  return {
    orders: orders.length,
    sales: sum(orders, (r) => r.sales),
    spend,
    avg: booked.length ? round(spend / booked.length) : 0,
    labels: booked.length,
    holds: sum(
      orders.filter((o) => o.stage === 'On hold'),
      (o) => o.cost,
    ),
    fba: orders.filter((o) => o.fba).length,
  }
}
export const history = archives.map(stats)
export function initState() {
  return {
    rate: null,
    incentive: null,
    po: null,
    cart: null,
    packed: {},
    growth: {},
    bay: { ...presets[0] },
    staff: 2,
    pace: 4,
    shift: 660,
    cal: true,
    method: 'app',
    batch: 0,
    completed: [],
  }
}

export function stockFor(orders) {
  // Opening inventory is a snapshot taken AFTER other handoffs, before the
  // remaining batch was set aside. Reserve the held order but don't dispatch it.
  const demand = orders.filter((o) => ready(o) || o.stage === 'On hold')
  // The reserved made-to-fit carton uses consumables, not a catalog box.
  const cartons = demand.map(cartonForOrder)
  const need = boxes.map((box) => cartons.filter((carton) => carton === box).length)
  const used = [...need, demand.length * 8, demand.length * 2]
  const opening = [48, 19, 5, 1, 320, 240]
  const threshold = [12, 6, 4, 0, 120, 60]
  const target = [35, 24, 16, 0, 810, 320]
  return supplies.map((p, i) => {
    const left = opening[i] - used[i]
    const unit = i === 4 ? 'ft' : i === 5 ? 'yd' : 'boxes'
    const amountPerUnit = i === 4 ? 1200 : i === 5 ? 110 : 1
    const reorder =
      left < threshold[i] ? Math.ceil((target[i] - left) / amountPerUnit / p.bundle) : 0
    return {
      ...p,
      opening: opening[i],
      used: used[i],
      left,
      threshold: threshold[i],
      unit,
      amountPerUnit,
      reorder,
    }
  })
}
export const initialCart = stockFor(archives[0]).map((p) => p.reorder)
export function purchase(cart) {
  const lines = supplies
    .map((p, i) => {
      const qty = cart[i] * p.bundle
      const unit = priceEach(p, qty)
      return { ...p, i, qty, each: unit, total: round(unit * qty) }
    })
    .filter((p) => p.qty)
  const subtotal = sum(lines, (p) => p.total)
  const ship = lines.length ? round(12 + sum(lines, (p) => cart[p.i]) * 3.25) : 0
  const tax = round(subtotal * 0.0825)
  return { lines, subtotal, ship, tax, total: round(subtotal + ship + tax) }
}
export const stops = {
  Depot: { name: 'Ridgeline Supply', address: 'Richardson, TX · Demo warehouse' },
  UPS: {
    name: 'The UPS Store',
    address: '819 W Arapaho Rd, Ste 24B',
    url: 'https://locations.theupsstore.com/tx/richardson/819-w-arapaho-rd',
  },
  FedEx: {
    name: 'FedEx Office',
    address: '1565 N Central Expy, Ste 100',
    url: 'https://local.fedex.com/en-us/tx/richardson/office-3115',
  },
  USPS: {
    name: 'Richardson Post Office',
    address: '433 Belle Grove Dr',
    url: 'https://tools.usps.com/locations/details/1379206',
  },
}
const travel = {
  Depot: { UPS: 8, USPS: 6, FedEx: 10 },
  UPS: { USPS: 7, FedEx: 12 },
  USPS: { FedEx: 8 },
}
const between = (a, b) => travel[a]?.[b] || travel[b]?.[a]
export const drivers = ['Alex', 'Sam']
export function planFor(orders, s) {
  const batch = orders.filter(ready)
  const packages = batch.map((o) => {
    const carton = cartonForOrder(o)
    return {
      id: o.id,
      carrier: o.carrier,
      dims: carton.ext,
      weight: weightFor(carton),
      units: o.qty,
      packed: o.stage === 'Packed',
    }
  })
  const { trips, unplaced } = packTrips(packages, s.bay)
  const assignments = Array.from({ length: s.staff }, () => [])
  const q = packages.filter((p) => !p.packed)
  q.forEach((p, i) => assignments[i % s.staff].push(p))
  const blocks = []
  let cursor = s.shift
  assignments.forEach((group, i) => {
    if (!group.length) return
    const end = s.shift + s.pace * group.length
    blocks.push({
      start: s.shift,
      end,
      name: drivers[i],
      label: 'Pack ' + units(group.length, 'order'),
      desc: units(group.length, 'carton') + ' · ' + s.pace + ' min each',
      ids: group.map((p) => p.id),
    })
    cursor = Math.max(cursor, end)
  })
  trips.forEach((trip, i) => {
    const launch = cursor,
      count = trip.packages.length
    const load = Math.ceil(count * 0.75) + 3
    blocks.push({
      start: cursor,
      end: cursor + load,
      name: drivers[0],
      label: 'Load trip ' + (i + 1),
      desc: units(count, 'package') + ' · last stop first',
      trip: i,
    })
    trip.start = cursor
    cursor += load
    trip.depart = cursor
    trip.route = []
    let prev = 'Depot'
    ;[...trip.stops, 'Depot'].forEach((key) => {
      const drive = between(prev, key)
      const group = trip.packages.filter((p) => p.carrier === key)
      const drop = key === 'Depot' ? 0 : Math.ceil(group.length / 3) + 4
      const start = cursor
      cursor += drive + drop
      trip.route.push({ key, depart: start, drive, arrival: start + drive, drop, packages: group })
      blocks.push({
        start,
        end: cursor,
        name: drivers[0],
        label:
          key === 'Depot' ? 'Return to your shipping garage' : 'Drive to ' + key + ' & drop off',
        desc:
          drive +
          ' min drive' +
          (drop ? ' · ' + units(group.length, 'package') + ' · ' + drop + ' min stop' : ''),
        trip: i,
      })
      prev = key
    })
    trip.end = cursor
    trip.duration = cursor - launch
  })
  return {
    trips,
    unplaced,
    packages,
    blocks,
    start: s.shift,
    end: cursor,
    count: packages.length,
    pack: q.length,
  }
}
