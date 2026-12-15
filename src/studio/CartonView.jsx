import React, { useLayoutEffect, useRef } from 'react'
import { boxes, heldId } from '../model.js'

const {
  inside: [length, width, height],
  orient: [depth, breadth, rise],
  units,
} = boxes.find(({ units }) => units === 3)
const { sin, cos, PI } = Math
const seq = (n, f) => Array.from({ length: n }, (_, i) => f(i))
const ease = (t, a, b) => {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const chalk = '#defff4'
const mint = '#9cdbcd'
const lime = '#c5fc88'

// Two small, stationary material maps: fine paper fibres and woven nylon
// with the puckering concentrated at its seams. Never sample wall time.
let materials
function texture(cloth) {
  const tile = document.createElement('canvas')
  tile.width = 320
  tile.height = 256
  const ctx = tile.getContext('2d')
  const data = ctx.createImageData(320, 256)
  let seed = 351
  for (let y = 0; y < 256; y++)
    for (let x = 0; x < 320; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      const i = (y * 320 + x) * 4
      let shade = ((seed >>> 20) / 4095 - 0.5) * 52
      if (cloth) {
        const u = x / 320,
          v = y / 256
        const seam = Math.pow(Math.max(Math.abs(2 * u - 1), Math.abs(2 * v - 1)), 3)
        const p = x * 0.078 + y * 0.129 + sin(x * 0.043 - y * 0.035) * 2.7
        shade += sin(x * PI * 0.65) * 5 + sin(y * PI * 0.78) * 4
        shade += (sin(p) + sin(p * 1.7 + cos(y * 0.07) * 3) + cos(p * 0.6 + x * 0.15)) * seam * 20
      }
      data.data[i] = data.data[i + 1] = data.data[i + 2] = shade > 0 ? 255 : 0
      data.data[i + 3] = Math.abs(shade)
    }
  ctx.putImageData(data, 0, 0)
  return tile
}

function render(ctx, t) {
  if (!materials) materials = [texture(false), texture(true)]
  ctx.clearRect(0, 0, 790, 590)
  ctx.lineCap = ctx.lineJoin = 'round'
  const settle = ease(t, 0.25, 4.25)
  const close = ease(t, 5.62, 7.07)
  const endFold = ease(t, 5.62, 6.32)
  const lidFold = ease(t, 6.02, 6.83)
  const sealed = ease(t, 5.87, 6.75)
  const az = ((42 - 16 * settle + 9 * close - 1.28 * t) * PI) / 180
  const el = ((20 + 17 * settle - 12 * close + 0.67 * t) * PI) / 180
  // Wait for the tallest handle and rear lid to drop before pushing in.
  const push = ease(t, 6.25, 7.35)
  const scale = 10.95 + 1.26 * ease(t, 2.4, 4.2) + 4.2 * push + 0.14 * t
  const center = 16 - 5.15 * ease(t, 1.6, 4.2) - 2.85 * push
  const point = (x, y, z) => [
    395 + scale * ((x - length / 2) * cos(az) - (y - width / 2) * sin(az)),
    295 -
      scale *
        (((x - length / 2) * sin(az) + (y - width / 2) * cos(az)) * sin(el) +
          (z - center) * cos(el)),
  ]
  const gradient = (a, b, ...colors) => {
    const g = ctx.createLinearGradient(...a, ...b)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  const rect = (x, y, w, h, c, r = 0) => {
    ctx.fillStyle = c
    if (r) {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fill()
    } else ctx.fillRect(x, y, w, h)
  }
  const path = (pts, c, weight = 1, fill) => {
    ctx.beginPath()
    pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    if (fill) {
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (c) {
      ctx.lineWidth = weight
      ctx.strokeStyle = c
      ctx.stroke()
    }
  }
  const glow = ([x, y], w, h, color, opacity = 1) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    ctx.globalAlpha *= opacity
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color + '00')
    rect(-1, -1, 2, 2, g)
    ctx.restore()
  }
  // Draw in local inches on an arbitrary planar surface. The same mapping
  // applies to graphics and textures throughout each flap's hinge rotation.
  const plane = (o, x, y, w, h, fn) => {
    ctx.save()
    ctx.transform((x[0] - o[0]) / w, (x[1] - o[1]) / w, (y[0] - o[0]) / h, (y[1] - o[1]) / h, ...o)
    fn()
    ctx.restore()
  }
  const grain = (w, h, opacity = 0.62, cloth = false) => {
    const prev = ctx.globalAlpha
    ctx.globalAlpha *= opacity
    ctx.drawImage(materials[cloth ? 1 : 0], 0, 0, w, h)
    ctx.globalAlpha = prev
  }
  const ink = (text, x, y, size, color) => {
    ctx.font = '600 ' + size + 'px "Geist Mono Variable", monospace'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  const barcode = (x, y, w, h) => {
    for (let i = 0; i < 37; i++) {
      const thickness = [1, 0.48, 0.54, 1.2, 0.47, 1.1, 0.69, 0.45, 0.68][i % 9]
      rect(x + (i * w) / 37, y, (thickness * w) / 56, h, '#1b2420')
    }
  }

  // Registration plane and contact pool.
  glow([392, 316], 393, 290, '#246e64', 0.28)
  const floor = (x, y) => point(x, y, -0.4)
  for (let n = -9; n <= 10; n++) {
    const k = n * 5
    path([floor(k, -30), floor(k, 50)], '#adebdb18', 0.74)
    path([floor(-34, k), floor(68, k)], '#adebdb18', 0.74)
    for (let i = -6; i <= 11; i++) {
      const [x, y] = floor(i * 5, k)
      rect(x - 1, y - 1, 2, 2, '#a8ebdd5e')
    }
  }
  for (const r of [25, 25.7]) {
    if (r > 25) ctx.setLineDash([2, 8])
    path(
      seq(181, (i) =>
        floor(length / 2 + r * cos((i * PI) / 90), width / 2 + r * sin((i * PI) / 90)),
      ),
      '#a8ebdd3f',
      0.8,
    )
    ctx.setLineDash([])
  }
  ctx.save()
  ctx.translate(...floor(length / 2, width / 2))
  ctx.rotate(-Math.atan2(sin(az) * sin(el), cos(az)))
  glow([0, 0], scale * 25, scale * 10, '#000303', 1)
  ctx.restore()
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  for (const extent of [
    [790, 0],
    [0, 590],
  ]) {
    const g = ctx.createLinearGradient(0, 0, ...extent)
    g.addColorStop(0, '#0000')
    g.addColorStop(0.18, '#000')
    g.addColorStop(0.82, '#000')
    g.addColorStop(1, '#0000')
    rect(0, 0, 790, 590, g)
  }
  ctx.restore()

  function panel(o, right, down, w, h, colors, alpha = 1, edge = '#ffe4bc', details) {
    const opposite = [right[0] + down[0] - o[0], right[1] + down[1] - o[1]]
    ctx.save()
    ctx.globalAlpha = alpha
    plane(o, right, down, w, h, () => {
      rect(0, 0, w, h, gradient([0, 0], [w * 0.1, h], ...colors))
      grain(w, h)
      details?.(w, h)
    })
    ctx.restore()
    path([o, right, opposite, down, o], edge, 1.13)
  }
  const dim = '#cbaa817a'
  panel(
    point(0, 0, 0),
    point(length, 0, 0),
    point(0, width, 0),
    length,
    width,
    ['#925c3c', '#553923'],
    1,
    dim,
  )
  panel(
    point(0, width, height),
    point(length, width, height),
    point(0, width, 0),
    length,
    height,
    ['#c68c55', '#854c2f', '#513523'],
    1,
    dim,
  )
  panel(
    point(length, 0, height),
    point(length, width, height),
    point(length, 0, 0),
    width,
    height,
    ['#ac784d', '#684127', '#48301f'],
    1,
    dim,
  )

  function flap(end, far) {
    const f = end ? endFold : lidFold
    const theta = ((145 + (end ? 3 : 0)) * (1 - f) * PI) / 180
    const edge = width / 2
    const base = far ? (end ? length : width) : 0
    const sign = far ? -1 : 1
    const span = end ? width : length
    const at = (u, v) => {
      const d = base + sign * v * cos(theta)
      const z = height + edge * 0.012 * (end ? 0 : 1) + v * sin(theta)
      return end ? point(d, u, z) : point(u, d, z)
    }
    const opacity = far ? 1 : 0.14 + 0.86 * ease(f, 0.04, 0.78)
    const colors = end ? ['#ab754b', '#d8a271'] : ['#d8a16b', '#f2c08c']
    const closed = ['#ffebc8', '#eeb783']
    const outer = ease(f, 0.27, 0.52)
    panel(
      at(0, 0),
      at(span, 0),
      at(0, edge),
      span,
      edge,
      colors,
      opacity,
      far || f > 0.4 ? '#ffdaab' : '#ecdec795',
      (w, h) => {
        ctx.globalAlpha *= outer
        rect(0, 0, w, h, gradient([0, far ? h : 0], [0, far ? 0 : h], ...closed))
        grain(w, h)
      },
    )
    path([at(0, 0), at(span, 0)], far ? '#6037188a' : '#ffe1c699', 1.4)
    path([at(0, edge), at(span, edge)], '#fff0db8a', 1.63)
  }
  if (endFold === 0) flap(true, true)
  if (lidFold === 0) flap(false, true)

  function buckle(x, y, s = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(s, s)
    rect(-0.83, -1.22, 1.72, 2.59, '#121611a8', 0.18)
    rect(
      -0.74,
      -1.2,
      1.48,
      2.36,
      gradient([-0.8, 0], [0.8, 0], '#4b4e43', '#080b09', '#3f443d'),
      0.16,
    )
    rect(-0.58, -1.02, 1.16, 0.32, '#090b0b', 0.04)
    rect(-0.58, 0.64, 1.16, 0.3, '#090b0b', 0.04)
    rect(
      -0.67,
      -0.58,
      1.34,
      1.08,
      gradient([0, -0.58], [0, 0.5], '#656456', '#31362f', '#191c1b'),
      0.12,
    )
    rect(-0.59, -1.17, 1.18, 0.055, '#acaf96')
    rect(-0.6, 0.53, 1.2, 0.058, '#878b7f')
    for (const i of [-1, 1]) rect(0.66 * i - 0.13, -0.33, 0.26, 0.6, '#080d10', 0.11)
    ctx.restore()
  }
  function web(x, y, w, h) {
    rect(x - 0.045, y, w + 0.12, h, '#101410a3')
    rect(x, y, w, h, gradient([x, y], [x + w, y], '#191b19', '#282b28', '#222423', '#171a19'))
    rect(x + 0.055, y, 0.046, h, '#b8bdb64d')
    rect(x + w - 0.11, y, 0.035, h, '#b8bdb63b')
    for (let i = 0; i < h; i += 0.11) rect(x, y + i, w, 0.034, '#71797633')
  }

  function cooler(i) {
    const offset = 0.45 + i * 1.02
    const down = ease(t, offset, offset + 1.47)
    const tuck = ease(t, offset + 0.44, offset + 1.44)
    const clearance = (length - depth * units) / (units + 1)
    const x = clearance + i * (depth + clearance)
    const y = (width - breadth) / 2
    const z = (height + 1.13 + 0.44 * i) * (1 - down)
    const pos = (a, b, c) => point(x + a, y + b, z + c)
    const w = breadth,
      d = depth,
      h = rise - 0.22
    const front = pos(0, 0, h)
    const body = [
      front,
      pos(0, w, h),
      pos(d, w, h),
      pos(d, 0, h),
      pos(d, 0, 0),
      pos(0, 0, 0),
      pos(0, w, 0),
    ]
    glow(point(x + d / 2, y + w / 2, 0.4), scale * 10, scale * 5, '#000000', 0.3 + down * 0.61)
    glow(pos(d / 2, w / 2, h / 2), scale * 11, scale * 10, '#16170e', 0.47)
    // Round the six projected corners, then wrap continuous side, front
    // and lid fabric around the soft shell within the 10 × 15 × 12 envelope.
    const outline = body.slice(1)
    const between = (a, b, l) => {
      const f = l / Math.hypot(a[0] - b[0], a[1] - b[1])
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    }
    ctx.save()
    ctx.beginPath()
    outline.forEach((a, index) => {
      const prev = outline[(index + 5) % 6],
        next = outline[(index + 1) % 6]
      const r = scale * 1.06
      const before = between(a, prev, r)
      if (index === 0) ctx.moveTo(...before)
      else ctx.lineTo(...before)
      ctx.quadraticCurveTo(...a, ...between(a, next, r))
    })
    ctx.closePath()
    ctx.fillStyle = '#3d4028'
    ctx.fill()
    ctx.strokeStyle = '#000d0dbf'
    ctx.lineWidth = 2.4
    ctx.stroke()
    ctx.clip()

    const fabric = (a, side) => {
      const colors = side
        ? ['#82824b', '#697138', '#767643', '#636636', '#383d20']
        : ['#7a7b44', '#646638', '#575e33', '#414723', '#262d19']
      rect(0, 0, a, h, gradient([0, 0], [0.1, h], ...colors))
      grain(a, h, 0.98, true)
      rect(
        0,
        0,
        a,
        h,
        gradient([0, 0], [a, 0], '#111a0b58', '#a6986706', '#121b0d00', '#24230819', '#211a1146'),
      )
      rect(0.25, 0.94, 0.05, h - 0.97, '#212916a6')
      rect(a - 0.38, 0.94, 0.074, h - 0.97, '#242818c2')
      rect(a - 0.3, 0.94, 0.05, h - 0.97, '#cdc98855')
      rect(
        0,
        h - 0.35,
        a,
        0.29,
        gradient([0, h - 0.35], [0, h - 0.06], '#161c1399', '#797948', '#303620'),
      )
      rect(0, 0.36, a, 0.47, gradient([0, 0.36], [0, 0.83], '#31352b', '#141816', '#23251f'))
      rect(0, 0.28, a, 0.071, '#dad59388')
      for (let k = 0; k < a; k += 0.135) rect(k, 0.54, 0.05, 0.1, '#c9c2ae68')
    }
    plane(front, pos(d, 0, h), pos(0, 0, 0), d, h, () => {
      fabric(d, true)
      rect(
        0,
        2.5,
        d,
        1.38,
        gradient([0, 2.5], [0, 3.88], '#10130f', '#30312c', '#24251f', '#141611'),
      )
      rect(0.08, 2.6, d - 0.16, 0.061, '#595d51')
      rect(0.08, 3.81, d - 0.16, 0.05, '#4d5045')
      ctx.save()
      ctx.translate(d * 0.48, 3.18)
      ctx.rotate(PI / 2)
      buckle(0, 0, 0.95)
      ctx.restore()
    })
    plane(pos(0, w, h), front, pos(0, w, 0), w, h, () => {
      fabric(w, false)
      for (const a of [3.36, w - 3.36]) {
        web(a - 0.67, 0, 1.34, h - 0.26)
        buckle(a, 3.53, 1.11)
      }
      for (const s of [-1, 1]) {
        const a = w / 2 + s * 0.55
        rect(a - 0.19, 0.42, 0.38, 0.45, '#141919', 0.09)
        rect(
          a - 0.22,
          0.64,
          0.44,
          1.47,
          gradient([a - 0.22, 0.7], [a + 0.22, 0.7], '#71746c', '#292c2a', '#121614'),
          0.085,
        )
        rect(a - 0.094, 0.88, 0.19, 0.84, '#111615', 0.029)
      }
    })
    plane(front, pos(d, 0, h), pos(0, w, h), d, w, () => {
      rect(0, 0, d, w, gradient([0, 0], [d, w], '#989c56', '#adb064', '#8a9249', '#b4b872'))
      grain(d, w, 1, true)
      rect(
        0,
        0,
        d,
        w,
        gradient([0, 0], [d, 0], '#f5f3b558', '#6a672737', '#2629092c', '#7170354d', '#d1cf8c45'),
      )
      for (const [inset, c] of [
        [0.19, '#3138209b'],
        [0.28, '#fff4c171'],
      ]) {
        ctx.beginPath()
        ctx.roundRect(inset, inset, d - 2 * inset, w - 2 * inset, 0.87)
        ctx.lineWidth = 0.07
        ctx.strokeStyle = c
        ctx.stroke()
      }
    })
    path([pos(0, w, h), front, pos(d, 0, h)], '#eedc99a4', 1.42)
    ctx.restore()

    // The far and near handles bow toward one another, then lie flat as
    // the bag enters its slot. Width and weave follow the projected ribbon.
    for (const back of [true, false]) {
      const strap = (u, q, shadow = false) => {
        const wave = Math.max(0, sin(u * PI)) ** 0.71
        const drift = (back ? -0.9 : 0.83) * wave * (0.76 + 0.24 * tuck)
        const v = 3.36 - q * 0.68 + u * (w - 6.72 + q * 1.36) + drift
        const travel = 0.05 + wave * (0.57 + 3.28 * tuck + q * 0.51 * tuck)
        const lift = shadow ? 0.02 : wave * ((4.94 + q * 0.68) * (1 - tuck) + 0.22)
        return pos(back ? d - travel : travel, v, h + lift)
      }
      const ribbon = (shadow) => [
        ...seq(29, (j) => strap(j / 28, 1, shadow)),
        ...seq(29, (j) => strap(1 - j / 28, -1, shadow)),
      ]
      path(ribbon(true), null, 0, '#2e321c54')
      path(
        ribbon(false),
        '#111611',
        1.12,
        gradient(strap(0, 1), strap(1, 1), '#181d17', '#3a3c37', '#181a1b', '#2d312a', '#0a100f'),
      )
      for (const side of [-0.8, 0.8])
        path(
          seq(25, (j) => strap(j / 24, side)),
          '#a9a9976b',
          0.58,
        )
      for (let k = 1; k < 36; k++)
        path([strap(k / 36, 0.96), strap(k / 36, -0.96)], '#95958526', 0.77)
    }
  }
  // Draw from far to near. In time, the near bag lands first, exposing the
  // next front face as each successive item descends.
  for (let i = units - 1; i >= 0; i--) cooler(i)
  const opacity = 0.083 + 0.917 * sealed
  const edge = sealed > 0.8 ? '#ffe9c5' : '#b1ebdba1'
  panel(
    point(0, width, height),
    point(0, 0, height),
    point(0, width, 0),
    width,
    height,
    ['#b57848', '#714027'],
    opacity,
    edge,
  )
  panel(
    point(0, 0, height),
    point(length, 0, height),
    point(0, 0, 0),
    length,
    height,
    ['#e3a569', '#af6b40'],
    opacity,
    edge,
    (w, h) => {
      ctx.globalAlpha *= sealed
      for (const x of [2.8, 4.36]) {
        rect(x, 11, 0.31, 1.62, '#49301b97')
        path(
          [
            [x - 0.5, 11.18],
            [x + 0.15, 10.27],
            [x + 0.8, 11.18],
          ],
          null,
          0,
          '#49301b97',
        )
      }
      rect(2.29, 12.87, 2.94, 0.21, '#49301b97')
      rect(0.74 * w, 0.116 * h, 0.175 * w, 0.17 * h, '#fff6e3dc')
      barcode(0.756 * w, 0.15 * h, 0.142 * w, 0.092 * h)
    },
  )
  if (endFold > 0) flap(true, true)
  flap(true, false)
  if (lidFold > 0) flap(false, true)
  flap(false, false)

  const seal = ease(t, 6.8, 7.28)
  if (seal > 0) {
    const lid = (x, y) => point(x, y, height + 0.15)
    const tape = (w, h) => {
      rect(0, 0, w, h, gradient([0, 0], [0, h], '#fff3c89c', '#fffde0ac', '#ffffe5b0', '#fff4cc70'))
      rect(0, h * 0.48, w, h * 0.045, '#6b432377')
      rect(0, h * 0.04, w, 0.054, '#fffbe6ce')
      rect(0, h * 0.94, w, 0.05, '#65441e75')
    }
    plane(lid(length, 6.8), lid(0, 6.8), lid(length, 9.2), length, 2.4, () =>
      tape(length * ease(seal, 0, 0.86), 2.4),
    )
    plane(point(0, 9.2, height), point(0, 6.8, height), point(0, 9.2, 0), 2.4, height, () => {
      const w = height * 0.18 * ease(seal, 0.8, 1)
      rect(0, 0, 2.4, w, '#fff0c562')
      rect(1.13, 0, 0.09, w, '#58372073')
    })
    const landing = ease(t, 7.09, 7.57)
    if (landing > 0) {
      ctx.save()
      ctx.globalAlpha = ease(landing, 0, 0.57)
      const label = (x, y) => point(x + 1.48, y + 9.76, height + 0.19 + 4.6 * (1 - landing))
      plane(label(0, 5.38), label(11.3, 5.38), label(0, 0), 11.3, 5.38, () => {
        rect(0.09, 0.16, 11.3, 5.38, '#5e402d6a', 0.1)
        rect(0, 0, 11.3, 5.38, '#fffaf0', 0.1)
        rect(0.47, 0.45, 1.43, 1.98, '#232b25')
        ink('#' + heldId, 6.57, 1.49, 2.13, '#19251e')
        rect(0.49, 2.73, 10.28, 0.11, '#26332a')
        barcode(0.49, 3.15, 10.34, 1.72)
      })
      ctx.restore()
    }
  }

  const measure = (a, b, dx, dy, value) => {
    const u = b[0] - a[0],
      v = b[1] - a[1],
      span = Math.hypot(u, v)
    const at = (f, w = 0) => [
      a[0] + dx + u * f + (w * v) / span,
      a[1] + dy + v * f - (w * u) / span,
    ]
    for (const i of [0, 1]) {
      const origin = i ? b : a
      path([origin, at(i)], '#c2ebdf70', 0.96)
      const [x, y] = at(i)
      rect(x - 2, y - 2, 4, 4, mint, 2)
    }
    const gap = 23 / span
    path([at(0), at(0.5 - gap)], mint, 0.85)
    path([at(0.5 + gap), at(1)], mint, 0.85)
    for (let i = 1; i < value; i++) {
      if (Math.abs(i / value - 0.5) < gap) continue
      path([at(i / value), at(i / value, i % 4 === 0 ? 6 : 3)], mint, 0.8)
    }
    const [x, y] = at(0.5)
    ctx.save()
    ctx.shadowColor = '#081313'
    ctx.shadowBlur = 5
    ink(value + '″', x, y, 18, chalk)
    ctx.restore()
  }
  ctx.save()
  ctx.globalAlpha = ease(t, 0.34, 1.19) * (1 - ease(t, 5.62, 6.65))
  const origin = point(0, 0, 0)
  measure(origin, point(length, 0, 0), 0, 35, length)
  measure(point(0, width, 0), origin, -39, 35, width)
  measure(point(length, 0, height), point(length, 0, 0), 65, 0, height)
  const fit = ease(t, 3.87, 4.65)
  for (let i = 0; i <= units; i++) {
    const a = point((i * length) / units, 0, 0)
    path(
      [
        [a[0], a[1] - 6 * fit],
        [a[0], a[1] + 6 * fit],
      ],
      lime,
      1.56,
    )
    glow(a, 9, 9, lime, 0.74 * fit)
  }
  ctx.restore()
}

export function CartonView({ t }) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const ctx = ref.current.getContext('2d')
    ctx.setTransform(1.5, 0, 0, 1.5, 0, 0)
    render(ctx, t)
  }, [t])
  return (
    <canvas
      width={1185}
      height={885}
      ref={ref}
      role="img"
      aria-label="Three Trail Coolers fit the carton for order #10482"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    />
  )
}
