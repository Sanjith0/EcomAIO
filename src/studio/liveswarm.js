/**
 * Liveswarm browser overlay, ported to a seekable clock.
 * https://github.com/liveswarm/liveswarm/tree/1e6e1bdf64800cbe3ba5c4c025fc4241059f0f44/liveswarm/plugin/overlay
 * Copyright (c) 2026 the Liveswarm authors. MIT, see public/licenses/liveswarm.txt.
 *
 * The plugin usually consumes asynchronous events. Here a time, an agent and
 * a list of [seconds, x, y] targets replace the queue and requestAnimationFrame.
 * No hooks, telemetry, executors, network connection or real outreach.
 */
import { clamp, progress } from './story.js'

export const POINTER = 'M0 0 L0 17.2 L4.5 13.1 L7.5 19.9 L10.4 18.6 L7.4 11.9 L13.6 11.7 Z'
const SUB_HUES = [24, 176, 84, 336, 222, 134, 304, 52]
const oklch = (l, c, h) => 'oklch(' + l + ' ' + c + ' ' + h + ')'
export function makeColor(idx) {
  const hue = idx === 0 ? 268 : (SUB_HUES[idx - 1] ?? (idx * 137.5) % 360)
  return {
    hue,
    base: oklch(0.71, 0.19, hue),
    deep: oklch(0.5, 0.17, hue),
    soft: oklch(0.85, 0.1, hue),
  }
}
export const colors = [1, 2, 3, 4].map(makeColor)
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

// Liveswarm moveTo() and tick(): a bounded perpendicular bend and quadratic
// Bezier interpolation, sampled rather than integrated over wall-clock time.
export function position(track, t, bend = 1) {
  const i = track.findIndex((p) => p[0] > t)
  if (i < 1) {
    const [, x, y] = i < 0 ? track.at(-1) : track[0]
    return { x, y }
  }
  const [start, sx, sy] = track[i - 1]
  const [end, x, y] = track[i]
  const dx = x - sx,
    dy = y - sy,
    dist = Math.hypot(dx, dy)
  if (dist < 1.5) return { x, y }
  const k = Math.min(dist * 0.2, 110) * bend * (dist < 60 ? 0.3 : 1)
  const cx = (sx + x) / 2 - (dy / dist) * k
  const cy = (sy + y) / 2 + (dx / dist) * k
  const e = easeIO(progress(t, start, end)),
    u = 1 - e
  return {
    x: u * u * sx + 2 * u * e * cx + e * e * x,
    y: u * u * sy + 2 * u * e * cy + e * e * y,
  }
}

export function trail(track, t, bend) {
  const steps = 22,
    segments = []
  let last = position(track, t - 0.44, bend)
  for (let i = 1; i <= steps; i++) {
    const k = i / steps
    const p = position(track, t - 0.44 * (1 - k), bend)
    if (Math.hypot(last.x - p.x, last.y - p.y) > 0.5) {
      segments.push({
        x1: last.x,
        y1: last.y,
        x2: p.x,
        y2: p.y,
        opacity: 0.5 * k * k,
        strokeWidth: 0.6 + 3.4 * k * k,
      })
    }
    last = p
  }
  return segments
}
export function tether(from, to) {
  const dx = to.x - from.x,
    dy = to.y - from.y
  const d = Math.hypot(dx, dy) || 1,
    bend = Math.min(d * 0.18, 40)
  const mx = (from.x + to.x) / 2 - (dy / d) * bend
  const my = (from.y + to.y) / 2 + (dx / d) * bend
  return ['M', from.x, from.y, 'Q', mx, my, to.x, to.y].join(' ')
}

// Predictable plate sizes avoid layout measurement while the camera moves.
export function declutter(agents, width = 1920, height = 1080) {
  const placed = []
  return agents.map(({ x, y, width: w, left }) => {
    const h = 44,
      flip = left ?? x + w + 38 > width
    const x0 = clamp(flip ? x - w - 12 : x + 22, 8, width - 8 - w)
    const y0 = y > height - 99 ? y - 59 : y + 30
    let yy = y0
    for (let i = 0; i < 49; i++) {
      yy = y0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (h + 4)
      if (yy < 4 || yy + h > height - 4) continue
      const hit = placed.some(
        (q) => x0 < q.x + q.w + 4 && x0 + w + 4 > q.x && yy < q.y + q.h + 2 && yy + h + 2 > q.y,
      )
      if (!hit) break
    }
    placed.push({ x: x0, y: yy, w, h })
    return { x: x0 - x, y: yy - y }
  })
}
