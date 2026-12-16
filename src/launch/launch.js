import { packTrips, presets } from '../cargo.js'
import { heldId, names, products, purchase, round, supplies } from '../model.js'
import { estimatePacking } from '../packing.js'
import { defaults, keyOf } from '../packing/present.js'

// One fictional day. All merchant estimates use the same sample lane as Box finder.
export const counts = { Amazon: 5000, Walmart: 1000, TikTok: 4000 }
export const fba = 2000
export const eligible = counts.Amazon - fba
const total = Object.values(counts).reduce((n, v) => n + v, 0)
const merchant = total - fba
const singles = merchant - eligible
const localPairs = 12
const localFedEx = 5
const localUSPS = 12
const plans = estimatePacking(defaults).plans
const pair = (size) =>
  plans.find((plan) => plan.cartons.length === 1 && keyOf(plan.cartons[0]) === size)
export const long = pair('30x12x10')
export const stacked = pair('15x12x20')
export const difference = round(long.total - stacked.total)
const single = estimatePacking({ ...defaults, qty: 1 }).plans[0]
const ground = single.rates.find((r) => r.carrier === 'FedEx' && r.service === 'Ground')
const fedEx = { ...single, rate: ground, total: round(ground.quote + single.materials) }
const baseline = round(
  eligible * long.total + (singles - localFedEx) * single.total + localFedEx * fedEx.total,
)

export const restockItems = supplies.filter((item) => item.unit === 'roll')
const restockCart = () => supplies.map((item) => ({ 'S-8511': 3, 'S-2789': 2 })[item.id] ?? 0)

export function initialLaunch() {
  return { pairs: eligible, approvedPairs: null, cart: restockCart(), approvedCart: null, shift: 0 }
}

export function resizeBatch(state, pairs) {
  if (!Number.isInteger(pairs) || pairs < 1 || pairs > eligible || state.pairs === pairs)
    return state
  return { ...state, pairs, approvedPairs: null }
}

export function editRestock(state, id, quantity) {
  const index = supplies.findIndex((item) => item.id === id && item.unit === 'roll')
  if (
    index < 0 ||
    !Number.isInteger(quantity) ||
    quantity < 0 ||
    quantity > 50 ||
    state.cart[index] === quantity
  )
    return state
  const cart = state.cart.slice()
  cart[index] = quantity
  return { ...state, cart, approvedCart: null }
}

export function launchSummary(state, incentive = null) {
  const { pairs, cart } = state
  const approved = pairs === state.approvedPairs
  const po = purchase(cart)
  const poApproved = po.total > 0 && state.approvedCart === cart.join(':')
  const pending = Number(!approved) + Number(!poApproved && po.total > 0) + Number(!incentive)
  const savings = round(pairs * difference)
  const revised = round(baseline - savings)
  return {
    counts,
    total,
    merchant,
    fba,
    eligible,
    pairs,
    approved,
    po,
    poApproved,
    pending,
    savings,
    baseline,
    revised,
    spend: approved ? revised : baseline,
    local: localOrders.length,
    pickups: merchant - localOrders.length,
    gross: (total + eligible) * products[0].price,
  }
}

// Interleave channels in a 10-order cycle. Local parcels get stable IDs in
// carrier order so the manifest and the sales ledger identify the same items.
const lanes = [
  'Amazon',
  'TikTok',
  'FBA',
  'Walmart',
  'TikTok',
  'Amazon',
  'TikTok',
  'FBA',
  'Amazon',
  'TikTok',
]
const positions = { Amazon: 0, TikTok: 0, Walmart: 0, FBA: 0 }
export const launchOrders = Array.from({ length: total }, (_, i) => {
  const lane = lanes[i % lanes.length]
  const rank = ++positions[lane]
  const pair = lane === 'Amazon'
  const channel = lane === 'FBA' ? 'Amazon' : lane
  const localIndex =
    pair && rank <= localPairs
      ? rank
      : lane === 'Walmart' && rank <= localFedEx
        ? rank + localPairs
        : lane === 'TikTok' && rank <= localUSPS
          ? rank + localPairs + localFedEx
          : 0
  const id = localIndex === 1 ? heldId : String(localIndex ? 20250 + localIndex : 20300 + i)
  const method = localIndex ? 'Local drop-off' : lane === 'FBA' ? 'FBA' : 'Carrier pickup'
  const carrier = pair
    ? 'UPS'
    : lane === 'FBA'
      ? null
      : localIndex && lane === 'Walmart'
        ? 'FedEx'
        : 'USPS'
  const qty = pair ? 2 : 1
  const search = [
    id,
    names[channel],
    method,
    carrier,
    qty === 2 ? 'Two-pack' : 'Single',
    products[0].name,
    products[0].sku,
  ]
    .join(' ')
    .toLowerCase()
  return { id, channel, method, carrier, qty, pairRank: pair ? rank : null, localIndex, search }
})
const localOrders = launchOrders
  .filter((o) => o.localIndex)
  .sort((a, b) => a.localIndex - b.localIndex)

export function shippingPlan(order, batch, proposed = false) {
  if (!order.carrier) return null
  if (order.qty === 1) return order.carrier === 'FedEx' ? fedEx : single
  return (proposed || batch.approved) && order.pairRank <= batch.pairs ? stacked : long
}

export function manifest(batch) {
  const packages = localOrders.map((order) => {
    const carton = shippingPlan(order, batch, true).cartons[0]
    return {
      order,
      id: order.id,
      carrier: order.carrier,
      weight: round(carton.tare + defaults.lb * order.qty),
      dims: carton.ext,
    }
  })
  const { trips, unplaced } = packTrips(packages, presets[0])
  for (const trip of trips) {
    // Solver output is in unloading order, with the hatch-side items first.
    trip.packages.forEach((box, i) => {
      box.load = trip.packages.length - i
    })
  }
  return { trips, unplaced }
}

export function filterOrders(
  { query = '', channel = 'All', method = 'All', scope = 'All' },
  batch,
) {
  const terms = query.toLowerCase().replaceAll('#', '').trim().split(/\s+/)
  return launchOrders.filter(
    (o) =>
      (channel === 'All' || channel === o.channel) &&
      (method === 'All' || method === o.method || (method === 'Merchant' && o.carrier)) &&
      (scope === 'All' ||
        (scope === 'Batch' ? o.pairRank && o.pairRank <= batch.pairs : o.qty === Number(scope))) &&
      terms.every((word) => o.search.includes(word)),
  )
}
