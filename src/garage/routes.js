import streets from '../../geo/richardson.json' with { type: 'json' }

// Geometry comes from the offline sample, never from the seller's address.
// Distance, heading and paint all use the very same centerline.
export const chart = streets
export const routeColor = (i) => (i % 2 === 0 ? '#0a716e' : '#b75a29')
export const line = (points) => 'M' + points.map(([x, y]) => x + ',' + y).join('L')
const clamp = (x) => Math.max(0, Math.min(1, x))
const length = ([x, y], [u, v]) => Math.hypot(x - u, y - v)

function road(from, to) {
  const points = chart.routes[from]?.[to]
  if (!points || points.length < 2) return null
  const at = [0]
  for (let i = 1; i < points.length; i++) at.push(at[i - 1] + length(points[i - 1], points[i]))
  return { from, to, points, at, size: at.at(-1), d: line(points), meters: chart.meters[from][to] }
}

function onPath(edge, offset) {
  const { points, at, size } = edge
  if (offset <= 0) return points[0]
  if (offset >= size) return points.at(-1)
  let lo = 0
  let hi = points.length - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (at[mid] > offset) hi = mid
    else lo = mid
  }
  const k = (offset - at[lo]) / (at[hi] - at[lo])
  return points[lo].map((n, i) => n + (points[hi][i] - n) * k)
}

function heading(edge, offset) {
  // Look to either side so a bend turns the whole vehicle, not just its nose.
  const [x, y] = onPath(edge, offset - 13)
  const [u, v] = onPath(edge, offset + 13)
  return (Math.atan2(v - y, u - x) * 180) / Math.PI
}

export function journey(trips) {
  const legs = []
  let cursor = 0
  let meters = 0
  for (const [trip, load] of trips.entries()) {
    let from = 'Depot'
    for (const to of [...load.stops, 'Depot']) {
      if (from === to) continue
      const edge = road(from, to)
      if (!edge) return null
      // Drive a little longer on the longest legs, with a short stop for
      // each handoff and a slightly longer changeover at the garage.
      const end = cursor + Math.pow(edge.size, 0.77)
      legs.push({ ...edge, trip, start: cursor, end })
      cursor = end + (to === 'Depot' ? 22 : 14)
      meters += edge.meters
      from = to
    }
  }
  if (!legs.length) return null
  for (const leg of legs) {
    leg.start /= cursor
    leg.end /= cursor
  }
  return { legs, meters }
}

// Short acceleration/deceleration zones leave the long straights at a
// constant velocity. Progress is a fraction of the full, multi-trip journey.
function travel(t) {
  const p = clamp(t)
  const k = 0.12
  if (p < k) return (p * p) / (2 * k * (1 - k))
  if (p > 1 - k) return 1 - ((1 - p) * (1 - p)) / (2 * k * (1 - k))
  return (p - k / 2) / (1 - k)
}

export function positionAt({ legs }, fraction) {
  const time = clamp(fraction)
  const index = legs.findLastIndex((leg) => leg.start <= time)
  const edge = legs[index]
  const current = travel((time - edge.start) / (edge.end - edge.start))
  const offset = edge.size * current
  let angle = heading(edge, offset)
  const next = legs[index + 1]
  if (next && time > edge.end) {
    const delta = ((heading(next, 0) - angle + 540) % 360) - 180
    const t = clamp((time - edge.end) / (next.start - edge.end))
    angle += delta * t * t * (3 - 2 * t)
  }
  return {
    index,
    current,
    angle,
    trip: edge.trip,
    point: onPath(edge, offset),
    arrived: current === 1 ? edge.to : null,
  }
}
