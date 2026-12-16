import { packTrips } from '../cargo.js'
import { isQueue } from './ledger.js'

const volume = ([x, y, z]) => x * y * z
const sorted = (dims) => [...dims].sort((a, b) => a - b)
const positive = (n) => Number.isFinite(n) && n > 0 && n <= 10000
const whole = (n) => Number.isSafeInteger(n) && n >= 0
const validDims = (dims) => dims?.length === 3 && dims.every(positive)
const dimensions = (row) => [row.length, row.width, row.height]
const fit = (small, large) =>
  small.every((edge, i) => edge <= large[i] + Number.EPSILON * large[i] * 4)

// Each cell holds one already-protected unit. Fill the bottom layer first;
// allow partial last rows and layers, but never include an empty outer plane.
function grids(dims, units) {
  const result = []
  for (let x = 1; x <= units; x++) {
    for (let y = 1; y <= Math.ceil(units / x); y++) {
      const grid = [x, y, Math.ceil(units / (x * y))]
      const inside = dims.map((n, i) => Number((n * grid[i]).toPrecision(15)))
      const [a, b, c] = sorted(inside)
      result.push({ units, grid, inside, edges: [a, b, c], area: a * b + b * c + a * c })
    }
  }
  return result.sort((a, b) => a.area - b.area || a.edges[2] - b.edges[2])
}

export function layouts(dims, qty, supplies = []) {
  if (!validDims(dims) || !whole(qty) || qty < 1 || qty > 12) return []
  const stock = supplies
    .filter((row) => whole(row.stock) && row.stock > 0 && validDims(dimensions(row)))
    .map((row) => ({
      sku: row.sku,
      stock: row.stock,
      inside: dimensions(row),
      edges: sorted(dimensions(row)),
    }))
    .sort((a, b) => volume(a.inside) - volume(b.inside))
  const plans = []
  const all = grids(dims, qty)
  function add(name, parts) {
    // Reserve stock only within a comparison row, never across alternative plans.
    const used = new Map()
    const groups = parts.map(([count, choices]) => {
      let parcel = choices[0]
      const box = stock.find((s) => {
        if (s.stock - (used.get(s.sku) || 0) < count) return false
        const match = choices.find((p) => fit(p.edges, s.edges))
        if (!match) return false
        parcel = match
        return true
      })
      if (box) used.set(box.sku, (used.get(box.sku) || 0) + count)
      return { ...parcel, count, box }
    })
    const id = JSON.stringify(groups.map((g) => [g.count, g.units, g.grid]))
    if (!plans.some((p) => p.id === id)) plans.push({ id, name, groups })
  }
  if (qty === 1) add('Single item', [[1, all]])
  else {
    if (qty > 2) add('Compact grid', [[1, [all[0]]]])
    for (const [axis, name] of ['End to end', 'Side by side', 'Stacked'].entries()) {
      add(name, [[1, [all.find((p) => p.grid[axis] === qty)]]])
    }
    if (stock.length) add('Stock fit', [[1, all]])
    if (qty > 2) {
      const half = Math.floor(qty / 2)
      add(
        'Two parcels',
        qty % 2
          ? [
              [1, grids(dims, half + 1)],
              [1, grids(dims, half)],
            ]
          : [[2, grids(dims, half)]],
      )
    }
    add('Separate boxes', [[qty, grids(dims, 1)]])
  }
  return plans
}

function cents(value) {
  if (!/^(?:\d{1,9}(?:\.\d{0,2})?|\.\d{1,2})$/.test(String(value))) return null
  return Math.round(Number(value) * 100)
}

export function quoteTotal({ service, days, postage, packaging } = {}, limit = '') {
  const p = cents(postage),
    b = cents(packaging)
  if (
    !service?.trim() ||
    days == null ||
    days === '' ||
    !whole(Number(days)) ||
    p === null ||
    b === null
  )
    return { reason: 'Incomplete' }
  const total = (p + b) / 100
  if (limit !== '' && !whole(Number(limit))) return { total, reason: 'Check limit' }
  if (limit !== '' && Number(days) > Number(limit)) return { total, reason: 'Too slow' }
  return { total }
}

// Keep inputs in the order entered. Only the summary ranks the complete quotes.
export function compareServices(plans, data, scope) {
  const quotes = data.scope === scope ? data.quotes || {} : {}
  const rows = plans.map((plan) => {
    const id = JSON.stringify([
      plan.id,
      ...plan.groups.map((g) => g.box && [g.box.sku, g.box.inside]),
    ])
    const saved = quotes[id]
    const entries = Array.isArray(saved) && saved.length ? saved : [{}]
    const prices = entries.map((quote) => ({
      name: plan.name,
      quote,
      ...quoteTotal(quote, data.limit),
    }))
    return { ...plan, id, entries, prices }
  })
  const complete = rows.flatMap((r) => r.prices).filter((p) => p.total != null)
  const eligible = complete
    .filter((p) => !p.reason)
    .sort((a, b) => a.total - b.total || a.quote.days - b.quote.days)
  const best = eligible[0]
  const ties = eligible.filter((p) => p.total === best.total).length
  return {
    rows,
    quotes,
    best,
    ties,
    next: eligible[1],
    count: complete.length,
    qualifying: eligible.length,
  }
}

export function restock(rows, changes = {}) {
  const lines = rows.map((row) => {
    const { stock, reorder, bundle, sku, price } = row
    const pack = whole(bundle) && bundle > 0
    const suggested =
      pack && whole(stock) && whole(reorder)
        ? Math.max(0, Math.ceil((reorder - stock) / bundle))
        : null
    const packs = Object.hasOwn(changes, sku) ? changes[sku] : (suggested ?? 0)
    const units = pack ? Number(packs) * bundle : 0
    const error =
      packs === '' || !whole(Number(packs)) || !whole(units) || (!pack && Number(packs) > 0)
        ? 'Enter a whole number of bundles.'
        : units > 0 && !/^[a-z0-9][a-z0-9.-]{0,59}$/i.test(sku)
          ? 'Check the Uline model in your file.'
          : null
    const cost = Number.isFinite(price) && price >= 0 ? Math.round(price * 100) * units : null
    const amount = whole(cost) ? cost / 100 : null
    return { ...row, suggested, packs, units, error, amount }
  })
  const selected = lines.filter((l) => l.units > 0)
  const cost = selected.reduce((sum, l) => sum + Math.round(l.amount * 100), 0)
  const total = selected.every((l) => l.amount !== null) && whole(cost) ? cost / 100 : null
  const text = lines.some((l) => l.error)
    ? ''
    : selected.map((l) => l.sku + ', ' + l.units).join('\n')
  return { lines, selected, total, text }
}

export const batchSize = 40
export function dispatchPlan(orders, bay, batch = 0) {
  const waiting = orders.filter(isQueue)
  const held = [],
    ready = []
  for (const o of waiting) {
    if (o.conflict || o.labels > 1) {
      held.push({
        ...o,
        reason: o.conflict
          ? 'Conflicting label reports'
          : 'Multiple labels. Check each parcel separately.',
      })
      continue
    }
    const dims = dimensions(o)
    const carrier = ['UPS', 'FedEx', 'USPS'].find(
      (c) => c.toLowerCase() === o.carrier?.trim().toLowerCase(),
    )
    const missing = []
    if (!carrier) missing.push('carrier')
    if (!validDims(dims)) missing.push('outside dimensions')
    if (!positive(o.weight)) missing.push('packed weight')
    if (missing.length) held.push({ ...o, reason: 'Check ' + missing.join(', ') })
    else ready.push({ ...o, dims, carrier })
  }
  const count = Math.ceil(ready.length / batchSize)
  const index = Math.max(0, Math.min(count - 1, batch))
  const packages = ready.slice(index * batchSize, (index + 1) * batchSize)
  const measured = !!bay && [...dimensions(bay), bay.payload].every(positive)
  const { trips, unplaced } = measured ? packTrips(packages, bay) : { trips: [], unplaced: [] }
  return {
    waiting: waiting.length,
    held,
    ready: ready.length,
    count,
    index,
    measured,
    packages,
    trips,
    unplaced,
  }
}

// Floating wall-clock times. Do not shift event times through the browser's
// time zone. Only the file creation stamp is UTC. Never include order IDs.
function floating(value) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return null
  const date = new Date(value + ':00Z')
  if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 16) !== value) return null
  return value.replace(/[-:]/g, '') + '00'
}
export function validSlot(slot) {
  return Boolean(floating(slot?.start) && floating(slot?.end) && slot.end > slot.start)
}
export function calendar(trips, slots, offset = 0, now = new Date()) {
  if (
    !trips.length ||
    trips.some((_, i) => !validSlot(slots[i]) || (i > 0 && slots[i].start < slots[i - 1].end))
  )
    return ''
  const stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z'
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Commerce Manager//Dispatch//EN']
  trips.forEach((trip, i) => {
    const start = floating(slots[i].start)
    lines.push(
      'BEGIN:VEVENT',
      'UID:' + now.valueOf() + '-' + offset + '-' + i + '@dispatch.local',
      'DTSTAMP:' + stamp,
      'DTSTART:' + start,
      'DTEND:' + floating(slots[i].end),
      'SUMMARY:Dispatch ' + (offset + 1) + '.' + (i + 1) + ' - ' + trip.stops.join(' / '),
      'DESCRIPTION:Parcel count: ' + trip.packages.length,
      'STATUS:TENTATIVE',
      'END:VEVENT',
    )
  })
  return [...lines, 'END:VCALENDAR', ''].join('\r\n')
}
