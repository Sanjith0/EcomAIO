// Only spec (SAE ft³) comes from Hyundai's 2023 Palisade Product Guide:
// https://www.hyundainews.com/assets/documents/original/50303-2023PalisadeProductSpecs20220630.pdf
// Inches and remaining cargo pounds are editable planning assumptions, NOT
// vehicle measurements or ratings. Check the opening, usable area, placard
// (less occupants and other loads), stackability and securement before loading.
export const presets = [
  { name: 'Both rows folded', length: 72, width: 44, height: 27, payload: 800, spec: 86.4 },
  { name: 'Third row folded', length: 40, width: 44, height: 27, payload: 800, spec: 45.8 },
  { name: 'All seats up', length: 16, width: 44, height: 27, payload: 800, spec: 18 },
]

const positive = (n) => Number.isFinite(n) && n > 0
const fits = (n, limit) => n <= limit + Number.EPSILON * 16 * limit

function orientations([a, b, c], bay) {
  const options = [
    [a, b, c],
    [b, a, c],
    [a, c, b],
    [c, a, b],
    [b, c, a],
    [c, b, a],
  ]
  const seen = new Set()
  const result = []
  for (const [l, w, h] of options) {
    if (l > bay.length || w > bay.width || h > bay.height || seen.has(l + ':' + w)) continue
    seen.add(l + ':' + w)
    // Heuristic preference for rotations that leave less trim waste in a
    // rectangular grid. Every individual placement is still checked in 3D.
    const grid = Math.floor(bay.length / l) * Math.floor(bay.width / w) * Math.floor(bay.height / h)
    result.push({ l, w, h, grid })
  }
  return result
}

// Internally d is distance from the seats, growing toward the hatch. Slide
// a candidate in at fixed y,z until it reaches the seats or the first cargo
// intersecting its cross-section. Reversing insertion gives a clear exit.
function place(item, loaded, bay, preferGrid) {
  let best = null
  const edges = new Set([0])
  for (const box of loaded) edges.add(box.y + box.w)

  function tryAt({ l, w, h, grid }, y, z, base) {
    if (!fits(y + w, bay.width) || !fits(z + h, bay.height)) return
    if (base && (l > base.l || w > base.w || item.pkg.weight > base.pkg.weight)) return
    let d = base ? base.d : 0
    for (const box of loaded) {
      if (box.y >= y + w || box.y + box.w <= y || box.z >= z + h || box.z + box.h <= z) continue
      d = Math.max(d, box.d + box.l)
    }
    if (!fits(d + l, bay.length)) return
    // A raised carton must rest entirely on one existing top face.
    if (base && !fits(d + l, base.d + base.l)) return
    const waste = preferGrid ? -grid : l
    if (
      !best ||
      d < best.d ||
      (d === best.d &&
        (waste < best.waste ||
          (waste === best.waste && (z < best.z || (z === best.z && y < best.y)))))
    ) {
      best = { pkg: item.pkg, d, y, z, l, w, h, waste }
    }
  }

  for (const option of item.options) {
    for (const y of edges) tryAt(option, y, 0, null)
    for (const base of loaded) tryAt(option, base.y, base.z + base.h, base)
  }
  return best
}

function plan(remaining, bay, preferGrid) {
  const trips = []
  while (remaining.length) {
    const loaded = []
    const deferred = []
    let weight = 0
    let volume = 0
    for (const item of remaining) {
      const total = weight + item.pkg.weight
      const box = fits(total, bay.payload) && place(item, loaded, bay, preferGrid)
      if (!box) {
        deferred.push(item)
        continue
      }
      loaded.push(box)
      weight = total
      volume += item.volume
    }
    // Inputs were prefiltered for individual fit, so an empty trip always
    // takes at least the first item. Stop groups remain contiguous on reversal.
    const packages = loaded.reverse().map(({ pkg, d, y, z, l, w, h }) => ({
      ...pkg,
      x: Math.max(0, bay.length - (d + l)),
      y,
      z,
      l,
      w,
      h,
    }))
    const stops = [...new Set(packages.map((p) => p.carrier))]
    const utilization = Math.min(1, volume / (bay.length * bay.width * bay.height))
    trips.push({ packages, stops, weight, utilization })
    remaining = deferred
  }
  return trips
}

function permutations(keys) {
  if (!keys.length) return [[]]
  return keys.flatMap((k) =>
    permutations(keys.filter((other) => other !== k)).map((rest) => [k, ...rest]),
  )
}

// Deterministic heuristic, not a proof of optimality. Try each of the three
// carriers' possible loading orders, prioritizing fewer trips, then fewer
// visits, then a fuller first trip. No road routing or vehicle scan is implied.
export function packTrips(packages, bay) {
  if (!bay || ![bay.length, bay.width, bay.height, bay.payload].every(positive)) {
    return { trips: [], unplaced: [...packages] }
  }
  const groups = new Map()
  const unplaced = []
  for (const pkg of packages) {
    const dims = pkg?.dims
    const valid =
      Array.isArray(dims) &&
      dims.length === 3 &&
      [...dims].every(positive) &&
      positive(pkg.weight) &&
      pkg.weight <= bay.payload &&
      ['UPS', 'USPS', 'FedEx'].includes(pkg.carrier)
    const options = valid ? orientations(dims, bay) : []
    if (!options.length) {
      unplaced.push(pkg)
      continue
    }
    if (!groups.has(pkg.carrier)) groups.set(pkg.carrier, [])
    const volume = dims[0] * dims[1] * dims[2]
    groups.get(pkg.carrier).push({ pkg, options, volume })
  }
  for (const group of groups.values()) {
    group.sort((a, b) => b.volume - a.volume || b.pkg.weight - a.pkg.weight)
  }
  let trips = null
  let visits = Infinity
  for (const order of permutations([...groups.keys()])) {
    const items = order.flatMap((carrier) => groups.get(carrier))
    for (const preferGrid of [true, false]) {
      const candidate = plan(items, bay, preferGrid)
      const count = candidate.reduce((sum, trip) => sum + trip.stops.length, 0)
      if (
        !trips ||
        candidate.length < trips.length ||
        (candidate.length === trips.length &&
          (count < visits ||
            (count === visits && candidate[0]?.utilization > trips[0]?.utilization)))
      ) {
        trips = candidate
        visits = count
      }
    }
  }
  return { trips, unplaced }
}
