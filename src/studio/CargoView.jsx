import React, { useLayoutEffect, useRef, useState } from 'react'
import { presets } from '../cargo.js'
import { heldId } from '../model.js'

const { length: L, width: W, height: H } = presets[0]
const TAU = 2 * Math.PI
const { cos, sin } = Math
const ramp = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a)))
const smooth = (x, a, b) => {
  const u = ramp(x, a, b)
  return u * u * (3 - 2 * u)
}
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))

// Sample in vehicle coordinates, not screen space. The same points stay
// registered to the glass, door panels and sheet metal throughout an orbit.
function surfaceSamples() {
  const groups = [[], [], [], []]
  function add(layer, x, y, z, size = 1) {
    groups[layer].push([x, y, z, size])
  }
  for (let i = 0; i <= 85; i++) {
    const x = 2 + i * 2.15
    const tail = smooth(x, 10, 1)
    const front = smooth(x, 171, 187)
    const wind = ramp(x, 113, 144)
    const roof = 39.8 - 2 * tail - 4.3 * smooth(x, 100, 116)
    const deck = 15.4 - 0.125 * (x - 144) - 4 * front
    const z = x < 113 ? roof : x > 144 ? deck : 36.5 - 21.1 * wind
    const w = 30 + 5 * wind - 2 * tail - 2 * front
    for (let j = -16; j <= 16; j++) {
      const f = j / 16
      const round = 1 - f * f
      add(
        x < 111 ? 1 : 2,
        x + round * (5 * smooth(x, 89, 115) - 1.7 * tail),
        f * w,
        z + round * (1.4 + 0.65 * wind),
        1 - 0.2 * round,
      )
    }
    const arch = Math.min(Math.abs(x - 35), Math.abs(x - 149))
    const bottom = arch < 19 ? -15 + Math.sqrt(19 * 19 - arch * arch) : -15
    const belt = 14.8 - 1.3 * tail - 3.7 * smooth(x, 135, 185)
    for (let j = 0; j <= 27; j++) {
      const h = -14.5 + 1.94 * j
      if (h > z - 0.65 || h < bottom) continue
      const glass = ramp(h, belt, z)
      const bulge = 1.6 * sin(Math.PI * ramp(h, -17, belt))
      const y = 37 + bulge - glass * (37 - w) - 3.6 * tail - 3.1 * front
      add(h > belt ? 2 : 3, x, -y, h, 0.9 + 0.2 * cos((h - 12) / 7))
      if (j % 2 === 0) add(0, x, y, h, 0.84)
    }
  }
  for (let i = -15; i <= 15; i++) {
    const s = i / 15
    for (let j = 0; j <= 22; j++) {
      const z = -13 + j * 2.1
      const tilt = smooth(z, 7, 35)
      add(2, -7.5 + 6 * tilt + s * s * 2.7, (33.5 - 4.5 * tilt) * s, z)
    }
  }
  return groups
}
const shellDots = surfaceSamples()
const floorDots = []
for (let i = -15; i <= 42; i++) {
  for (let j = -20; j <= 21; j++) {
    const fade = 1 - smooth(Math.hypot((i - 15) / 29, j / 19), 0.58, 1)
    if (fade > 0) floorDots.push([i * 6, j * 6, -30, fade])
  }
}

// Small, deterministic paper texture. Keep it in carton-local space so the
// fibres follow their face, including on a reverse seek.
let fibres
function paper() {
  if (fibres) return fibres
  const tile = document.createElement('canvas')
  tile.width = tile.height = 192
  const ctx = tile.getContext('2d')
  const bits = ctx.createImageData(192, 192)
  let seed = 592
  for (let i = 0; i < bits.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const light = seed & 65536 ? 255 : 0
    bits.data[i] = bits.data[i + 1] = bits.data[i + 2] = light
    bits.data[i + 3] = seed >>> 27
  }
  ctx.putImageData(bits, 0, 0)
  fibres = tile
  return tile
}

function camera(t) {
  const push = smooth(t, 0.1, 3.7)
  const settle = smooth(t, 3, 7.8)
  const az = ((23 + 25 * push - 28 * settle + 1.9 * t - 0.27 * t * t) * TAU) / 360
  const el = ((18 + 14 * push - 4 * settle + 1.5 * t) * TAU) / 360
  const scale = 5.12 + push * 2.32 + settle * 0.65 + 0.1 * t
  const focus = 91 - push * 45 - settle * 3
  const height = 5 + push * 4
  // Camera at negative x (hatch), negative y (driver side), positive z.
  // z=0 is the cargo deck. Shell coordinates are an illustrative silhouette,
  // not a trace or a measured vehicle model.
  const p = (x, y, z) => [
    580 + ((x - focus) * cos(az) - y * sin(az)) * scale,
    385 - (((x - focus) * sin(az) + y * cos(az)) * sin(el) + (z - height) * cos(el)) * scale,
  ]
  return { p, az, el, scale }
}

// The film, the interactive canvas and its SVG hit areas all use identical
// depth ordering. The workspace alone can pull a selected carton to the fore.
function depthOrder(placements, selectedId) {
  const placed = new Set()
  const order = []
  function paint(a) {
    if (placed.has(a)) return
    placed.add(a)
    for (const b of placements) {
      if (b.x + b.l <= a.x || b.y + b.w <= a.y || b.z >= a.z + a.h) continue
      if (b.x >= a.x + a.l || b.y >= a.y + a.w || b.z + b.h <= a.z) paint(b)
    }
    order.push(a)
  }
  placements.forEach(paint)
  const index = order.findIndex((b) => b.id === selectedId)
  if (index >= 0) order.push(...order.splice(index, 1))
  return order
}

export function vehicleShapes(t, packages, selectedId) {
  const { p } = camera(t)
  return depthOrder([...packages].reverse(), selectedId).map((box) => {
    const { x, y, z, l, w, h } = box
    const pt = (u, v, k) => p(x + l * u, y + w * v - W / 2, z + k * h)
    const points = [pt(0, 1, 1), pt(1, 1, 1), pt(1, 0, 1), pt(1, 0, 0), pt(0, 0, 0), pt(0, 1, 0)]
    return { box, points: points.join(' ') }
  })
}

function draw(ctx, t, trip, inspection, selectedId, displayWidth) {
  const { p, az, el, scale } = camera(t)
  const mint = inspection ? '#407976' : '#b2ece0'
  const white = inspection ? '#173c40' : '#e1fff6'
  const lime = inspection ? '#00675c' : '#c5fc88'
  const path = (points, stroke, alpha = 1, width = 1, fill, curve = false) => {
    if (!alpha) return
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (let i = 1; i < points.length; i++) {
      const a = points[i],
        b = points[i + 1]
      if (curve && b) ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      else ctx.lineTo(...a)
    }
    const prev = ctx.globalAlpha
    ctx.globalAlpha *= alpha
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = inspection ? width * 1.4 : width
      ctx.stroke()
    }
    ctx.globalAlpha = prev
  }
  const line = (coords, ...args) =>
    path(
      coords.map((a) => p(...a)),
      ...args,
    )
  const arc = (coords, alpha = 0.48, width = 1.05, color = mint, fill) =>
    line(coords, color, alpha, width, fill, true)
  const gradient = (a, b, ...colors) => {
    const g = ctx.createLinearGradient(...a, ...b)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  const glow = ([x, y], w, h, c, opacity = 1) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, c)
    g.addColorStop(1, c + '00')
    ctx.globalAlpha *= opacity
    ctx.fillStyle = g
    ctx.fillRect(-1, -1, 2, 2)
    ctx.restore()
  }
  const dot = ([x, y], r, color = white) => {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, TAU)
    ctx.fillStyle = color
    ctx.fill()
  }

  ctx.clearRect(0, 0, 1160, 770)
  ctx.lineJoin = ctx.lineCap = 'round'

  // Registration marks and a scanner sweep projected onto the ground.
  const ground = (x, y) => p(x, y, -30)
  if (inspection) {
    const mesh = (points, tone, base) => {
      ctx.beginPath()
      for (const [x, y, z, size] of points) {
        const [u, v] = p(x, y, z)
        if (u < 0 || u > 1160 || v < 0 || v > 770) continue
        const r = size * base
        ctx.moveTo(u + r, v)
        ctx.arc(u, v, r, 0, TAU)
      }
      ctx.fillStyle = tone
      ctx.fill()
    }
    mesh(floorDots, '#467f7b54', 1.48)
    ctx.save()
    ctx.translate(...ground(91, 0))
    ctx.rotate(-Math.atan2(sin(el) * sin(az), cos(az)))
    glow([0, 0], scale * 120, scale * 33, '#466462', 0.21)
    glow([0, 0], scale * 100, scale * 22, '#5e7371', 0.17)
    ctx.restore()
    const tones = ['#47716d22', '#308b805a', '#34877e6a', '#315f6175']
    shellDots.forEach((group, i) => mesh(group, tones[i], scale * 0.305))
  } else {
    glow([556, 381], 585, 387, '#2b9081', 0.26)
    const scan = -45 + 270 * (t / 7)
    for (let i = -10; i <= 15; i++) {
      const d = i * 12
      path([ground(d, -135), ground(d, 135)], mint, 0.085, 0.7)
      path([ground(-115, d), ground(210, d)], mint, 0.085, 0.7)
      for (let j = -10; j <= 10; j++) {
        const [x, y] = ground(d, j * 12)
        if (x < 0 || x > 1160 || y < 0 || y > 770) continue
        const bright = Math.max(0, 1 - Math.abs(d - scan) / 22)
        dot([x, y], 1 + bright * 0.75, bright > 0.35 ? '#9ef6d1ab' : '#7bcdbd68')
      }
    }
    for (const r of [87, 89, 111]) {
      ctx.setLineDash(r === 89 ? [2, 10] : [])
      path(
        seq(161, (i) => ground(64 + r * cos((i * TAU) / 160), r * sin((i * TAU) / 160))),
        mint,
        r === 89 ? 0.27 : 0.16,
        0.75,
      )
    }
    const endScan = ground(scan, 0)
    const floorSpacing = (20 * scale) / Math.hypot(cos(az), sin(az) / sin(el))
    const unit = floorSpacing / 20 / scale
    const startScan = [
      endScan[0] - floorSpacing * unit * cos(az),
      endScan[1] + (floorSpacing * unit * sin(az)) / sin(el),
    ]
    path([ground(scan, -120), ground(scan, 120)], mint, 0.25)
    path(
      [ground(scan - 22, -120), ground(scan, -120), ground(scan, 120), ground(scan - 22, 120)],
      null,
      0.16,
      0,
      gradient(startScan, endScan, '#73ffe000', '#73ffe0'),
    )
    ctx.save()
    ctx.translate(...ground(91, 0))
    ctx.rotate(-Math.atan2(sin(el) * sin(az), cos(az)))
    glow([0, 0], scale * 121, scale * 44, '#000506', 0.98)
    ctx.restore()
  }

  function wheel(x, y) {
    const side = Math.sign(y)
    const at = (a, r, b = 0) => [x + r * cos(a), y + side * b, -14.6 + r * sin(a)]
    const circle = (r, b) => seq(65, (i) => at((i * TAU) / 64, r, b))
    if (inspection) {
      glow(ground(x, y - side * 5), 23 * scale, 5.5 * scale, '#4c6766', 0.28)
      glow(ground(x, y - side * 5), 14 * scale, 2 * scale, '#284947', 0.55)
    } else glow(ground(x, y - side * 5), 15 * scale, 3 * scale, '#000202', 0.93)
    const inner = circle(15.4, -10)
    line(inner, mint, 0.24, 1, inspection ? '#949f9e' : '#071415')
    for (let i = 0; i < 56; i++) {
      const a = (i * TAU) / 56
      if (cos(a) > 0.2 && sin(a) > 0.1) continue
      line([at(a, 15.3, -10), at(a + 0.035, 15.5, -5), at(a, 15.35, -0.6)], mint, 0.18, 0.73)
    }
    const upper = p(x, y, 1),
      lower = p(x, y, -30)
    const tire = inspection
      ? gradient(upper, lower, '#f3f8f8', '#d7e2e1', '#9cacab')
      : gradient(upper, lower, '#204b46', '#0c2323', '#10211f')
    line(circle(15.4, -0.5), mint, 0.82, 1.45, tire)
    line(circle(14.8, 0), white, 0.25, 0.9)
    line(circle(13.5, 0.2), mint, 0.18, 0.8)
    line(circle(10.5, 0.35), white, 0.68, 1.45, inspection ? '#ffffff' : '#071315')
    line(circle(9.7, 0), mint, 0.56, 0.8)
    line(circle(7.7, -0.3), mint, 0.34, 1, inspection ? '#6e8886' : '#23443e')
    line(circle(6, -0.3), mint, 0.22, 0.7)
    const alloy = inspection
      ? gradient(upper, lower, '#fcffff', '#819693', '#ffffff')
      : gradient(upper, lower, '#ecfff8', '#518b81', '#d6f7ee')
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 + 0.33
      for (const d of [-1, 1]) {
        const spoke = [
          at(a - 0.18 * d, 2, 0.8),
          at(a + 0.16 * d, 6, 1),
          at(a + 0.18 * d, 10, 0),
          at(a + 0.32 * d, 10, 0),
          at(a + 0.36 * d, 6, 1),
          at(a + 0.15 * d, 2, 0.8),
        ]
        line(spoke, white, 0.55, 0.75, alloy)
      }
      dot(p(...at(a, 2.1, 1)), 0.26 * scale, mint)
    }
    line(circle(1.65, 1), white, 0.78, 1, alloy)
  }

  function flank(s) {
    const side = (arr, y = 38.4) => arr.map(([x, z, w = y]) => [x, w * s, z])
    const trim = (arr, ...args) => arc(side(arr), ...args)
    // Roof rail, A-pillar, belt and shoulder folds.
    trim(
      [
        [-2, 33, 29],
        [3, 38, 30],
        [11, 39, 30.8],
        [56, 40, 31],
        [99, 39.6, 31],
        [111, 38.4, 30.5],
        [120, 35, 30],
        [144, 15, 34],
        [151, 14, 36],
        [176, 11, 36],
        [184, 8, 34],
        [187, 3, 31],
        [187, -8, 31],
        [184, -14, 31],
        [168, -17, 36],
      ],
      0.81,
      1.55,
      white,
    )
    trim(
      [
        [10, 40, 27],
        [14, 41.7, 27],
        [29, 42.2, 27],
        [95, 41.8, 27],
        [105, 40, 27],
        [108, 39.8, 27],
      ],
      0.65,
      1.55,
    )
    trim(
      [
        [14, 39.8, 28],
        [31, 40.6, 28],
        [106, 40.2, 28],
      ],
      0.42,
    )
    trim(
      [
        [-3, 11, 34],
        [3, 13, 36],
        [31, 14, 37],
        [72, 14.3, 37],
        [107, 14.2, 37],
        [147, 13, 36],
        [177, 10, 35],
      ],
      0.7,
      1.2,
    )
    trim(
      [
        [-4, 5, 35],
        [7, 7],
        [57, 8],
        [115, 8],
        [154, 9],
        [182, 7, 35],
      ],
      0.48,
    )
    trim(
      [
        [0, 3, 36],
        [15, 4],
        [95, 6],
        [158, 8],
        [182, 6, 35],
      ],
      0.26,
    )
    trim(
      [
        [53, -12],
        [61, -13],
        [123, -13],
        [130, -10],
      ],
      0.57,
    )
    trim(
      [
        [52, -16, 37],
        [58, -18, 37],
        [125, -18, 37],
        [131, -16, 37],
      ],
      0.87,
      1.4,
    )
    trim(
      [
        [53, -14.8],
        [130, -14.8],
      ],
      0.33,
      2.3,
    )
    trim(
      [
        [-5, -10, 33],
        [2, -14, 36],
        [16, -16, 38],
      ],
      0.86,
    )
    for (const x of [35, 149]) {
      for (const r of [17.7, 19.3]) {
        const points = seq(29, (i) => {
          const a = Math.PI * (1 - i / 28)
          return [x + r * cos(a), -15 + r * sin(a), 39 + 1.3 * sin(a)]
        })
        trim(points, r === 17.7 ? 0.83 : 0.46, r === 17.7 ? 1.45 : 0.95)
      }
    }
    const glass = gradient(
      p(86, s * 32, 37),
      p(83, s * 37, 12),
      inspection ? '#d9edee7a' : '#599a934c',
      inspection ? '#91b6b670' : '#16464284',
      inspection ? '#cae3dd62' : '#5e98905e',
    )
    for (const outline of [
      [
        [10, 34, 31.8],
        [36, 35, 32],
        [44, 34, 32],
        [47, 15, 36],
        [25, 15, 36],
        [15, 17, 36],
        [8, 28, 33],
        [10, 34, 31.8],
      ],
      [
        [47, 35, 32],
        [86, 35.5, 32],
        [86, 15, 36],
        [51, 15, 36],
        [47, 35, 32],
      ],
      [
        [90, 35, 32],
        [106, 35, 32],
        [116, 32, 32],
        [137, 15, 36],
        [90, 15, 36],
        [90, 35, 32],
      ],
    ]) {
      line(side(outline), mint, 0.68, 1.06, glass)
    }
    trim(
      [
        [8, 33, 32],
        [9, 25, 34],
        [15, 16, 36],
        [23, 13.3, 37],
        [65, 13.7, 37],
        [137, 14, 36],
      ],
      0.85,
      1.45,
      white,
    )
    trim(
      [
        [4, 32, 31],
        [10, 17, 36],
        [16, 14, 37],
        [25, 13, 37],
      ],
      0.52,
      2.1,
    )
    for (const x of [49, 88, 137]) {
      trim(
        [
          [x, 14, 37],
          [x + 1, 5],
          [x + 0.5, -4],
          [x - 3, -13, 38],
        ],
        0.54,
        0.92,
      )
    }
    for (const x of [56, 95]) {
      trim(
        [
          [x, 9, 38.5],
          [x + 8, 9, 38.5],
          [x + 8, 10.2, 38.4],
          [x, 10.2, 38.4],
          [x, 9, 38.5],
        ],
        0.81,
        1,
        white,
        '#558a85',
      )
    }
    trim(
      [
        [126, 15, 36],
        [129, 18, 41],
        [124, 19, 44],
        [123, 22, 44],
        [130, 22, 43],
        [134, 19, 40],
        [133, 16, 38],
        [130, 15, 37],
      ],
      0.8,
      1.15,
      mint,
      inspection ? '#b9cdcc' : '#184a43',
    )
    trim(
      [
        [123, 20, 44],
        [129, 20, 44],
        [134, 18.5, 40],
      ],
      0.7,
    )
    trim(
      [
        [169, 7],
        [182, 6, 36],
        [185, 5, 34],
        [185, -5, 34],
        [182, -7, 36],
        [181, 4, 36],
        [169, 7],
      ],
      0.9,
      1.25,
      white,
      '#55908560',
    )
    trim(
      [
        [184, -10, 34],
        [174, -11, 37],
        [173, -13, 37],
        [183, -12, 34],
      ],
      0.55,
    )
  }

  ctx.save()
  ctx.globalAlpha = inspection ? 0.145 : 0.42
  wheel(149, 38)
  wheel(35, 38)
  if (inspection) ctx.globalAlpha = 0.37
  flank(1)
  ctx.restore()
  line(
    [
      [-4, -34, -14],
      [184, -34, -14],
      [184, 34, -14],
      [-4, 34, -14],
      [-4, -34, -14],
    ],
    mint,
    0.29,
    1,
    inspection ? '#d6e0df6e' : '#0a2323',
  )
  for (const x of [1, 35, 72, 110, 149, 180])
    line(
      [
        [x, -36, -14],
        [x, 36, -14],
      ],
      mint,
      0.19,
    )
  // Curved transverse ribs: roof, windscreen, hood, cowl and bumper.
  for (const [x, y, z, bow, lift] of [
    [6, 30, 38, -2, 1],
    [106, 31, 39, 5, 1],
    [116, 30, 35, 5, 1.2],
    [144, 34, 15, 5, 1.8],
    [177, 36, 10, 6, 0.4],
    [187, 31, 3, 2, 0.1],
    [187, 31, -9, 2, 0],
    [183, 32, -14, 2, -2],
  ]) {
    arc(
      [
        [x, -y, z],
        [x + bow * 0.8, -y * 0.78, z + lift],
        [x + bow, y * 0.08, z + lift],
        [x + bow * 0.8, y * 0.78, z + lift],
        [x, y, z],
      ],
      0.62,
      1.1,
    )
  }
  line(
    [
      [113, -29, 36],
      [119, 0, 37],
      [113, 29, 36],
      [144, 33, 15],
      [149, 0, 16.6],
      [144, -33, 15],
      [113, -29, 36],
    ],
    mint,
    0.43,
    1,
    inspection
      ? gradient(p(110, 0, 36), p(144, 0, 14), '#9ac1bb94', '#e2f4f185', '#94bebaab')
      : gradient(p(110, 0, 36), p(144, 0, 14), '#72b3a272', '#184c4938', '#639e9872'),
  )
  for (const s of [-1, 1]) {
    arc(
      [
        [115, 29 * s, 36],
        [124, 30 * s, 31],
        [144, 34 * s, 15],
      ],
      0.7,
      1.3,
    )
    arc(
      [
        [145, 31 * s, 15],
        [156, 28 * s, 15],
        [179, 25 * s, 11],
      ],
      0.72,
      1.13,
    )
    arc(
      [
        [150, 23 * s, 16],
        [171, 22 * s, 14],
        [182, 19 * s, 11],
      ],
      0.36,
    )
  }
  for (const [x1, x2] of [
    [33, 74],
    [79, 106],
  ]) {
    line(
      [
        [x1, -23, 40],
        [x2, -23, 40],
        [x2, 23, 40],
        [x1, 23, 40],
        [x1, -23, 40],
      ],
      mint,
      0.32,
      1,
      inspection ? '#a0cfcd69' : '#24575359',
    )
  }
  wheel(149, -38)
  wheel(35, -38)
  flank(-1)
  // Rear quarter, wraparound glass and split vertical lamps.
  arc(
    [
      [4, -30, 37],
      [1, -19, 38],
      [1, 19, 38],
      [4, 30, 37],
      [0, 30, 33],
      [-3, 0, 34],
      [0, -30, 33],
      [4, -30, 37],
    ],
    0.86,
    1.28,
    mint,
    inspection ? '#e6eeee' : '#1e4e49',
  )
  arc(
    [
      [0, -29, 33],
      [-3, -29, 27],
      [-5, -32, 15],
      [-7, 0, 13],
      [-5, 32, 15],
      [-3, 29, 27],
      [0, 29, 33],
    ],
    0.83,
    1.15,
    white,
    inspection ? '#c3dedb67' : '#2b605a54',
  )
  arc(
    [
      [-5, -33, 12],
      [-7, -16, 11],
      [-7, 16, 11],
      [-5, 33, 12],
    ],
    0.69,
  )
  arc(
    [
      [-5, -32, -3],
      [-8, 0, -4],
      [-5, 32, -3],
    ],
    0.61,
    1.4,
  )
  arc(
    [
      [-2, -36, -6],
      [-8, -34, -6],
      [-9, 0, -7],
      [-8, 34, -6],
      [-2, 36, -6],
    ],
    0.83,
    1.5,
    white,
  )
  arc(
    [
      [-3, -35, -13],
      [-8, -32, -14],
      [-9, 0, -15],
      [-8, 32, -14],
      [-3, 35, -13],
    ],
    0.83,
    1.34,
  )
  for (const s of [-1, 1]) {
    const rear = (a) => a.map(([x, y, z]) => [x, y * s, z])
    arc(
      rear([
        [5, 30, 37],
        [0, 31, 32],
        [-5, 34, 14],
        [-6, 35, 4],
        [-5, 35, -6],
        [-3, 35, -13],
      ]),
      0.9,
      1.37,
    )
    arc(
      rear([
        [1, 29, 33],
        [-3, 31, 15],
        [-5, 27, 10],
        [-6, 27, -2],
        [-5, 25, -4],
      ]),
      0.73,
    )
    const lamp = rear([
      [-5, 30, 12],
      [-6, 32, 12],
      [-5, 35, 10],
      [2, 37, 9],
      [3, 37, 7],
      [-2, 36, 6],
      [-3, 35, -1],
      [-5, 31, -1],
      [-5, 30, 12],
    ])
    line(lamp, white, 0.75, 1.08, '#63aca575')
    for (const y of [31, 33.4])
      line(
        rear([
          [-5, y, 10],
          [-5, y, 1],
        ]),
        white,
        0.8,
        1.9,
      )
    arc(
      rear([
        [-6, 32, -8],
        [-7, 24, -8],
        [-7, 23, -10],
        [-6, 32, -10],
      ]),
      0.63,
      1,
      mint,
      '#4f7973',
    )
  }
  arc(
    [
      [-7, -13, 0],
      [-7, -13, 7],
      [-7, 13, 7],
      [-7, 13, 0],
    ],
    0.39,
  )
  arc(
    [
      [-3, -10, 35],
      [-3, 10, 35],
    ],
    0.8,
    2,
  )

  // A band of light travels over the original wire drawing during the
  // reveal. Only existing contour pixels catch the light, not empty space.
  if (!inspection && t < 2.65) {
    const centre = -215 + 1680 * smooth(t, -0.27, 2.92)
    ctx.save()
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = gradient(
      [centre - 176, 0],
      [centre + 68, 0],
      '#78e8ce00',
      '#78e8ce10',
      '#83fce421',
      '#d2fff643',
      '#abffdd00',
    )
    ctx.fillRect(centre - 176, 0, 244, 770)
    ctx.restore()
  }

  const bay = (x, y, z) => p(x, y - W / 2, z)
  const corners = (z) => [bay(0, 0, z), bay(L, 0, z), bay(L, W, z), bay(0, W, z), bay(0, 0, z)]
  path(corners(0), mint, 0.9, 1.5, inspection ? '#eef5f4' : '#123632')
  for (let x = 0; x < L; x += 4) path([bay(x, 0, 0), bay(x, W, 0)], mint, 0.23, 0.76)
  for (let y = 0; y < W; y += 4) path([bay(0, y, 0), bay(L, y, 0)], mint, 0.23, 0.76)
  ctx.setLineDash([4, 5])
  path(corners(H), white, 0.5, 1.12)
  for (const x of [0, L])
    for (const y of [0, W]) path([bay(x, y, 0), bay(x, y, H)], white, 0.56, 1.05)
  ctx.setLineDash([])

  const second = t >= 3.4
  const local = second ? t - 3.4 : t
  const boxes = (trip?.packages ?? []).slice().reverse()
  const fade = second ? 0 : smooth(t, 3.01, 3.4)
  const placements = boxes.map((b, i) => {
    if (inspection) return { ...b, lift: 0, opacity: 1 }
    const start = second ? i * 0.12 : 0.28 + i * 0.094
    const f = ramp(local, start, start + 0.67)
    const lift = (1 - f) ** 3 * 33 + fade * 8
    return { ...b, lift, opacity: smooth(f, 0, 0.39) * (1 - fade) }
  })
  function carton(b) {
    const { x, y, z, l, w, h, lift, opacity, id } = b
    if (!opacity) return
    const active = id === (inspection ? selectedId : heldId)
    const pt = (u, v, k = 0) => bay(x + l * u, y + w * v, z + lift + k * h)
    const top = pt(0, 0, 1),
      bottom = pt(0, 0)
    const muted = inspection && selectedId != null && !active
    const palette = inspection
      ? active
        ? ['#90f3c9', '#35ca9e', '#21b892', '#008676', '#078d79', '#006359']
        : muted
          ? ['#ffffff', '#f5f8f8', '#eef2f2', '#dce6e5', '#e1e8e8', '#cad6d4']
          : ['#ffffff', '#ecf1f0', '#e2eaea', '#c5d1cf', '#c6d2d2', '#a5b5b4']
      : active
        ? ['#e4ffbc', lime, '#b1e879', '#79af4e', '#6d9c47', '#476834']
        : b.carrier === 'FedEx'
          ? ['#ffe1be', '#e8ac7b', '#d99262', '#a75a38', '#ad6a45', '#6e3e2b']
          : b.carrier === 'USPS'
            ? ['#fff0da', '#f6d09d', '#eeb880', '#b98254', '#be885d', '#805135']
            : ['#ffebc8', '#eeb783', '#e3a569', '#af6b40', '#b57848', '#714027']
    ctx.save()
    ctx.globalAlpha = opacity
    const c = bay(x + l / 2, y + w / 2, z)
    glow(
      c,
      (w + l) * 0.5 * scale,
      scale * (w + l) * 0.31,
      inspection ? '#435d59' : '#080d09',
      (inspection ? 0.26 : 0.56) / (lift + 1),
    )
    if (active)
      glow(
        pt(0.5, 0.5, 0.5),
        l * scale,
        w * scale,
        inspection ? '#40cdad' : '#b1ff78',
        inspection ? 0.21 : 0.37,
      )
    // Draw each face in local UV coordinates. Tape, labels, markings and
    // grain inherit the same affine projection as their supporting plane.
    function face(origin, u, v, a, b, kind) {
      ctx.save()
      ctx.transform(
        (u[0] - origin[0]) / a,
        (u[1] - origin[1]) / a,
        (v[0] - origin[0]) / b,
        (v[1] - origin[1]) / b,
        ...origin,
      )
      const rect = (x, y, w, h, color) => {
        ctx.fillStyle = color
        ctx.fillRect(x * a, y * b, w * a, h * b)
      }
      const i = kind * 2
      rect(0, 0, 1, 1, gradient([0, 0], [a * 0.18, b], palette[i], palette[i + 1]))
      ctx.globalAlpha *= inspection ? 0.31 : 0.65
      ctx.drawImage(paper(), 0, 0, a, b)
      ctx.globalAlpha = opacity
      if (kind !== 0) {
        const base = inspection ? '#234543' : '#27140a'
        rect(
          0,
          0.73,
          1,
          0.27,
          gradient([0, b * 0.73], [0, b], base + '00', base + (inspection ? '20' : '37')),
        )
        rect(0, 0, 1, 0.05, gradient([0, 0], [0, b * 0.05], '#ffffff50', '#ffffff00'))
      }
      if (kind === 0) {
        rect(
          0,
          0.427,
          1,
          0.146,
          gradient([0, b * 0.427], [0, b * 0.573], '#ffffff92', '#ffffff49', '#ffffff77'),
        )
        rect(0, 0.496, 1, 0.009, '#32414674')
        rect(0, 0.429, 1, 0.007, '#ffffffa6')
        rect(0, 0.57, 1, 0.008, '#36474a59')
        const offset = (Number(id) % 4) * 0.024
        const lx = 0.075 + offset,
          ly = 0.647 + offset * 0.42
        const size = Math.min(0.36, 5.9 / l)
        rect(lx, ly + 0.009, size, 0.246, '#442d2142')
        rect(lx, ly, size, 0.246, '#ffffff')
        rect(lx + size * 0.08, ly + 0.032, size * 0.17, 0.061, '#363f37')
        rect(lx + size * 0.34, ly + 0.031, size * 0.53, 0.014, '#5c6359')
        rect(lx + size * 0.34, ly + 0.065, size * 0.3, 0.012, '#77766d')
        for (let k = 0; k < 19; k++)
          rect(
            lx + size * (0.08 + k * 0.044),
            ly + 0.126,
            size * (k % 4 === 0 ? 0.034 : 0.019),
            0.082,
            '#313831',
          )
        // Edge occlusion on a lid tucked against a taller neighbouring box.
        const shade = inspection ? '#294344' : '#5d2b0d'
        for (const other of placements) {
          if (!other.opacity || other.z + other.h <= z + h || other.lift > 4) continue
          const u0 = Math.max(0, (other.x - x) / l)
          const u1 = Math.min(1, (other.x + other.l - x) / l)
          const v0 = Math.max(0, (other.y - y) / w)
          const v1 = Math.min(1, (other.y + other.w - y) / w)
          ctx.globalAlpha = opacity * other.opacity * (1 - other.lift / 4)
          if (other.y === y + w && u0 < u1)
            rect(
              u0,
              0.76,
              u1 - u0,
              0.24,
              gradient([0, b], [0, b * 0.76], shade + '51', shade + '00'),
            )
          if (other.y + other.w === y && u0 < u1)
            rect(u0, 0, u1 - u0, 0.24, gradient([0, 0], [0, b * 0.24], shade + '51', shade + '00'))
          if (other.x === x + l && v0 < v1)
            rect(0.8, v0, 0.2, v1 - v0, gradient([a, 0], [a * 0.8, 0], shade + '51', shade + '00'))
          if (other.x + other.l === x && v0 < v1)
            rect(0, v0, 0.2, v1 - v0, gradient([0, 0], [a * 0.2, 0], shade + '51', shade + '00'))
        }
      } else if (kind === 2) {
        rect(0.427, 0, 0.146, 0.18, '#ffffff62')
        rect(0.495, 0, 0.009, 0.17, '#39515073')
        rect(0.69, 0.69, 0.2, 0.155, '#ffffffaf')
        for (let k = 0; k < 9; k++)
          rect(0.712 + 0.018 * k, 0.72, k % 3 ? 0.006 : 0.01, 0.086, '#2b2926')
      } else {
        const weight = 0.8 / l
        for (const u of [0.09, 0.09 + weight * 1.8]) {
          rect(u, 0.695, weight * 0.3, 0.103, '#4d321c99')
          path(
            [
              [a * u - 0.32, b * 0.695],
              [a * u + 0.12, b * 0.64],
              [a * u + 0.56, b * 0.695],
            ],
            null,
            0.63,
            0,
            '#4d321c',
          )
        }
        rect(0.09 - weight * 0.4, 0.82, weight * 2.9, 0.018, '#4d321c99')
        if (l > 24) {
          rect(0.74, 0.116, 0.175, 0.17, '#fff6e3dc')
          for (let k = 0; k < 12; k++)
            rect(0.756 + 0.012 * k, 0.15, k % 2 ? 0.005 : 0.008, 0.09, '#3b3c33')
        }
      }
      ctx.restore()
    }
    face(top, pt(0, 1, 1), bottom, w, h, 2)
    face(top, pt(1, 0, 1), bottom, l, h, 1)
    face(top, pt(1, 0, 1), pt(0, 1, 1), l, w, 0)
    path([top, bottom], '#ffffff', 0.56, 1.04)
    path([pt(1, 0, 1), top, pt(0, 1, 1)], '#ffffff', 0.91, 1.36)
    path(
      [top, pt(1, 0, 1), pt(1, 1, 1), pt(0, 1, 1), pt(0, 1), bottom, pt(1, 0), pt(1, 0, 1)],
      active ? lime : inspection ? '#365453' : '#392619',
      active ? 1 : muted ? 0.48 : 0.6,
      active ? 1.9 : 1.22,
    )
    ctx.restore()
  }
  depthOrder(placements, inspection ? selectedId : null).forEach(carton)

  for (const x of [0, L])
    for (const y of [0, W])
      for (const z of [0, H]) {
        if (x === L && y === W && z === 0) continue
        const a = bay(x, y, z)
        path([bay(x === 0 ? 3 : L - 3, y, z), a, bay(x, y === 0 ? 3 : W - 3, z)], white, 0.97, 1.68)
        path([a, bay(x, y, z === 0 ? 3 : H - 3)], white, 0.87, 1.45)
        dot(a, 2)
      }
  const label = (at, text, size, color) => {
    ctx.save()
    ctx.font = (inspection ? '600 ' : '500 ') + size + 'px "Geist Mono Variable", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.shadowColor = inspection ? '#fff' : '#081313'
    ctx.shadowBlur = 6
    ctx.strokeStyle = inspection ? '#ffffffef' : '#081313ab'
    ctx.lineWidth = inspection ? 7 : 4
    ctx.strokeText(text, ...at)
    ctx.fillText(text, ...at)
    ctx.restore()
  }
  const labelSize = inspection ? Math.min(41, Math.max(27, 11700 / displayWidth)) : 18
  const measure = (a, b, offset, value) => {
    const add = ([x, y], k) => [x + offset[0] * k, y + offset[1] * k]
    const start = add(a, 1),
      end = add(b, 1)
    for (const v of [a, b]) {
      path([add(v, 0.14), add(v, 1.08)], mint, 0.37, 0.85)
      dot(add(v, 1), inspection ? 3.4 : 2, mint)
    }
    const dx = end[0] - start[0],
      dy = end[1] - start[1]
    const span = Math.hypot(dx, dy)
    const at = (t, tick = 0) => [
      start[0] + t * dx + (tick * dy) / span,
      start[1] + t * dy - (tick * dx) / span,
    ]
    const gap = Math.min(
      0.43,
      (inspection ? (dx === 0 ? labelSize * 0.79 : labelSize + 8) : 24) / span,
    )
    path([start, at(0.5 - gap)], mint, 0.8, 0.88)
    path([at(0.5 + gap), end], mint, 0.8, 0.88)
    for (let step = 2; step < value; step += 2) {
      const pct = step / value
      if (Math.abs(pct - 0.5) < gap) continue
      path(
        [at(pct), at(pct, (step % 6 === 0 ? 5 : 2.5) * (inspection ? 1.7 : 1))],
        mint,
        0.67,
        0.87,
      )
    }
    label(at(0.5), value + '″', labelSize, white)
  }

  // Feather the close-up into the host artboard, never an opaque backing.
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [1160, 0],
    [0, 770],
  ]) {
    const g = ctx.createLinearGradient(0, 0, x, y)
    g.addColorStop(0, '#0000')
    g.addColorStop(0.075, '#000')
    g.addColorStop(0.88, '#000')
    g.addColorStop(1, '#0000')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1160, 770)
  }
  ctx.restore()

  ctx.save()
  ctx.globalAlpha = inspection ? 1 : smooth(t, 0.49, 1.35)
  const left = bay(0, W, H)
  const close = smooth(t, 0.45, 2.8)
  measure(left, bay(L, W, H), inspection ? [-12 - 39 * close, -116 - 12 * close] : [-12, -55], L)
  measure(
    left,
    bay(0, W, 0),
    [Math.max((inspection ? Math.max(39, labelSize + 3) : 31) - left[0], -146), 0],
    H,
  )
  measure(
    bay(0, W, 0),
    bay(0, 0, 0),
    inspection ? [-51 - 77 * close, 118 - 27 * close] : [-66, 52],
    W,
  )
  ctx.restore()

  if (inspection) return
  const selected = placements.find((b) => b.id === heldId)
  if (selected && second) {
    const u = smooth(local, 0.45, 1.14)
    const { x, y, z, l, w, h } = selected
    const anchor = bay(x + l * 0.71, y, z + h * 0.54)
    const bend = [anchor[0] + 72, anchor[1] + 119]
    const end = [bend[0] + 144, bend[1]]
    ctx.save()
    ctx.globalAlpha = u
    glow(anchor, 33, 33, lime, 0.34)
    dot(anchor, 6, '#1b2f21')
    dot(anchor, 3.4, lime)
    path([anchor, bend, end], lime, 0.97, 1.45)
    label([bend[0] + 72, bend[1] - 23], '#' + heldId, 26, lime)
    ctx.restore()
  }
}

export function CargoView({ t, trip, inspection = false, selectedId = null }) {
  const ref = useRef(null)
  const [width, setWidth] = useState(null)
  // Refit the lettering on narrow displays without remounting the observer
  // or forcing a synchronous layout on every frame of a camera move.
  useLayoutEffect(() => {
    if (!inspection || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [inspection])
  useLayoutEffect(() => {
    const canvas = ref.current
    const ctx = canvas.getContext('2d')
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0)
    draw(ctx, t, trip, inspection, selectedId, inspection ? (width ?? canvas.clientWidth) : 1160)
  }, [t, trip, inspection, selectedId, width])
  return (
    <canvas
      ref={ref}
      width={1740}
      height={1155}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      role="img"
      aria-label={`Cargo bay with ${trip?.packages.length ?? 0} planned parcels`}
    />
  )
}
