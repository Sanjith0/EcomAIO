import {
  boxes,
  buildRates,
  destinations,
  freight,
  item,
  priceEach,
  round,
  unitWeight,
  vol,
} from './model.js'

// Planning fixtures only. "Eligible" tests a simulated delivery deadline,
// not a carrier's acceptance rules, service area or actual delivery times.
const limit = 12
const [a, b, c] = item
const rotations = [item, [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]]
const outsideOf = (inside) => inside.map((d, i) => d + (i === 2 ? 0.625 : 0.375))

function range(name, value, min, max, integer = false) {
  if (
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    (integer && !Number.isInteger(value))
  ) {
    throw new RangeError(
      name + ' must be ' + (integer ? 'an integer ' : '') + 'from ' + min + ' to ' + max,
    )
  }
}

function options({ qty = 2, lb = unitWeight, dest = 0, pad = 0, stack = true, days = 0 }) {
  range('qty', qty, 1, limit, true)
  range('lb', lb, 0.1, 50)
  range('dest', dest, 0, destinations.length - 1, true)
  range('pad', pad, 0, 3)
  range('days', days, 0, 7, true)
  if (typeof stack !== 'boolean') throw new RangeError('stack must be true or false')
  return { qty, lb, dest, pad, stack, days }
}

// Material and tare are estimated from the six nominal INSIDE faces, in
// square inches. Only the outside dimensions enter the shipping calculation.
function fabricated(inside, kind) {
  const [l, w, h] = inside
  const area = 2 * (l * w + l * h + w * h)
  return {
    id: kind + ':' + inside.join('x'),
    inside: [...inside],
    outside: outsideOf(inside),
    area,
    price: round(0.45 + 0.0018 * area),
    tare: round(0.0012 * area),
  }
}

/** Full rectangular grid in the product's original axis order. Padding
 * applies once per wall, never between adjacent items. */
export function makeCarton(grid, pad = 0) {
  range('pad', pad, 0, 3)
  if (
    !Array.isArray(grid) ||
    grid.length !== 3 ||
    ![...grid].every((n) => Number.isInteger(n) && n > 0) ||
    vol(grid) > limit
  ) {
    throw new RangeError('grid must contain three positive integer counts for at most 12 items')
  }
  const inside = grid.map((count, i) => item[i] * count + 2 * pad)
  const units = vol(grid)
  return {
    ...fabricated(inside, 'exact'),
    units,
    grid: [...grid],
    orient: [...item],
    capacity: units,
    capacityGrid: [...grid],
  }
}

// Evaluate one orientation for the entire box at a time. Catalog orientation
// wins ties. Floor-first traversal guarantees support even for partial grids.
function fit(inside, pad, stack, preferred = item) {
  const usable = inside.map((d) => Math.max(0, d - 2 * pad))
  let best = null
  for (const orient of [preferred, ...rotations]) {
    const grid = usable.map((d, i) => {
      // Compare in the original coordinate space: subtracting the two pads
      // can make an exact decimal fit (e.g. 16.06 - 1.06) just under 15.
      let count = Math.floor(d / orient[i])
      if ((count + 1) * orient[i] + 2 * pad <= inside[i]) count++
      if (count && count * orient[i] + 2 * pad > inside[i]) count--
      return i === 2 && !stack ? Math.min(1, count) : count
    })
    const capacity = vol(grid)
    if (!best || capacity > best.capacity) best = { orient: [...orient], grid, capacity, usable }
  }
  return best
}

function fillBox(box, { orient, grid: capacityGrid, capacity }, units) {
  const [x, y] = capacityGrid
  // Occupied bounding grid; the final row or layer can be incomplete.
  const grid = [Math.min(units, x), Math.min(y, Math.ceil(units / x)), Math.ceil(units / (x * y))]
  return { ...box, grid, units, orient, capacityGrid, capacity }
}

function exactSizes({ qty, pad, stack }) {
  const sizes = []
  for (let x = 1; x <= qty; x++) {
    for (let y = 1; x * y <= qty; y++) {
      for (let z = 1; x * y * z <= qty && (stack || z === 1); z++) {
        sizes.push(makeCarton([x, y, z], pad))
      }
    }
  }
  return { sizes, rejected: [] }
}

function stockSizes({ qty, pad, stack }) {
  const sizes = [],
    rejected = []
  for (const box of boxes) {
    const result = fit(box.inside, pad, stack, box.orient)
    if (!result.capacity) {
      rejected.push({
        ...box,
        ...result,
        units: 0,
        reason: 'No rotation fits one item with this clearance.',
      })
      continue
    }
    const stock = { ...box, price: priceEach(box, box.bundle) }
    for (let n = 1; n <= Math.min(result.capacity, qty); n++) sizes.push(fillBox(stock, result, n))
  }
  return { sizes, rejected }
}

// buildRates prices parcels independently. Cache per distinct box AND fill
// for this request, rejoining by service index (not its price-sorted rank).
function quotePlans(sizes, { qty, lb, dest, days }) {
  const cache = new Map()
  for (const box of sizes) {
    const rates = buildRates([box], lb, dest)
    cache.set(
      box,
      rates.sort((a, b) => a.index - b.index),
    )
  }
  return (cartons) => {
    const parcels = cartons.map((box) => cache.get(box))
    const rates = freight
      .map(({ carrier, service, divisor, base, increment }, index) => {
        const transit = parcels[0][index].days
        let cents = 0,
          oversize = 0
        const billable = parcels.map((rates) => {
          const r = rates[index]
          cents += Math.round(r.quote * 100)
          oversize += r.oversize
          return r.billable[0]
        })
        return {
          carrier,
          service,
          divisor,
          base,
          increment,
          index,
          days: transit,
          billable,
          quote: cents / 100,
          oversize,
          eligible: !days || transit <= days,
        }
      })
      .sort((a, b) => a.quote - b.quote || a.days - b.days || a.index - b.index)
    const rate = rates.find((r) => r.eligible) ?? null
    const materials = round(cartons.reduce((sum, b) => sum + b.price, 0))
    const volume = cartons.reduce((sum, b) => sum + vol(b.inside), 0)
    return {
      id: cartons.map((b) => b.id + '@' + b.units).join('|'),
      cartons,
      rates,
      rate,
      postage: rate?.quote ?? null,
      materials,
      total: rate ? round(materials + rate.quote) : null,
      volume,
      fill: Math.round((100 * qty * vol(item)) / volume),
    }
  }
}

function compare(a, b) {
  return (
    (a.total ?? Infinity) - (b.total ?? Infinity) ||
    (a.rate?.days ?? Infinity) - (b.rate?.days ?? Infinity) ||
    a.cartons.length - b.cartons.length ||
    a.materials - b.materials ||
    (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  )
}

/** All order-independent splits. Each stock SKU/fill pair appears once in
 * sizes; exact sizes instead represent all axis-specific full grids. If the
 * deadline is impossible, keep plans for inspection, with rate, postage,
 * total, best and singles null. Invalid inputs throw RangeError. */
export function estimatePacking({ mode = 'exact', ...input } = {}) {
  if (mode !== 'exact' && mode !== 'stock') throw new RangeError('mode must be exact or stock')
  const settings = options(input)
  const { sizes, rejected } = mode === 'exact' ? exactSizes(settings) : stockSizes(settings)
  sizes.sort((a, b) => b.units - a.units)
  const quote = quotePlans(sizes, settings)
  const plans = [],
    path = []
  function visit(left, start) {
    if (left === 0) {
      plans.push(quote([...path]))
      return
    }
    // Nondecreasing size index permits repetitions but no parcel permutations.
    for (let i = start; i < sizes.length; i++) {
      const carton = sizes[i]
      if (carton.units > left) continue
      path.push(carton)
      visit(left - carton.units, i)
      path.pop()
    }
  }
  visit(settings.qty, 0)
  plans.sort(compare)
  const best = plans[0]?.rate ? plans[0] : null
  const singles = best ? (plans.find((p) => p.cartons.length === settings.qty) ?? null) : null
  return { plans, best, singles, rejected }
}

/** Uniform-rotation maximum, not a proof about mixed orientations. The
 * returned grid describes capacity; plan.cartons[0].grid describes the
 * occupied extent, filled x then y then z. Fit is independent of deadline. */
export function checkCarton({ inside, ...input } = {}) {
  const settings = options(input)
  if (
    !Array.isArray(inside) ||
    inside.length !== 3 ||
    ![...inside].every((d) => Number.isFinite(d) && d > 0) ||
    !Number.isSafeInteger(Math.ceil(vol(outsideOf(inside))))
  ) {
    throw new RangeError(
      'inside must contain three positive, finite dimensions in inches with a safe volume',
    )
  }
  const result = fit(inside, settings.pad, settings.stack)
  const fits = result.capacity >= settings.qty
  let plan = null
  if (fits) {
    const box = fillBox(fabricated(inside, 'custom'), result, settings.qty)
    plan = quotePlans([box], settings)([box])
  }
  return { ...result, fits, plan }
}
