import React, { useLayoutEffect, useRef } from 'react'

const { min, max, sin, cos, PI } = Math
const clamp = (n, a = 0, b = 1) => min(b, max(a, n))
const smooth = (n, a = 0, b = 1) => {
  const u = clamp((n - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const shell = '#fff0c5'
const chalk = '#e3fff4'
const mint = '#b6f0dc'
const mono = '"Geist Mono Variable", ui-monospace, monospace'

function brushes(ctx) {
  const gradient = (x, y, u, v, ...colors) => {
    const g = ctx.createLinearGradient(x, y, u, v)
    colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c))
    return g
  }
  const path = (pts, color, weight = 1, fill) => {
    ctx.beginPath()
    ctx.moveTo(...pts[0])
    for (let i = 1; i < pts.length; i++) ctx.lineTo(...pts[i])
    if (fill) {
      ctx.closePath()
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (color) {
      ctx.strokeStyle = color
      ctx.lineWidth = weight
      ctx.stroke()
    }
  }
  const rect = (x, y, w, h, color, r = 0) => {
    ctx.fillStyle = color
    if (!r) return ctx.fillRect(x, y, w, h)
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  const wash = ([x, y], w, h, color) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(w, h)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    rect(-1, -1, 2, 2, g)
    ctx.restore()
  }
  return { gradient, path, rect, wash }
}

// Material maps are shared by all boxes, not rebuilt on each drag or frame.
const cache = new Map()
function map(key, w, h, draw) {
  if (!cache.has(key)) {
    const tile = document.createElement('canvas')
    tile.width = w
    tile.height = h
    draw(tile.getContext('2d'))
    cache.set(key, tile)
  }
  return cache.get(key)
}
function fibres(cloth) {
  const w = 320,
    h = 240
  return map(cloth ? 'cloth' : 'paper', w, h, (ctx) => {
    const pix = ctx.createImageData(w, h)
    let seed = 3271
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        let shade = ((seed >>> 20) / 4095 - 0.5) * 47
        if (cloth) {
          const edge = max(Math.abs((x / w) * 2 - 1), Math.abs((y / h) * 2 - 1)) ** 3
          const wave = x * 0.102 + y * 0.116 + sin(0.034 * x - y * 0.047) * 2.26
          shade +=
            edge *
            16 *
            (sin(wave) + sin(2.1 * wave + cos(y * 0.07) * 3) + cos(x * 0.18 + wave * 0.66))
          shade += sin(x * 1.52) * 4 + sin(y * 2.08) * 5
        }
        const i = (y * w + x) * 4
        pix.data[i] = pix.data[i + 1] = pix.data[i + 2] = shade > 0 ? 255 : 0
        pix.data[i + 3] = Math.abs(shade)
      }
    ctx.putImageData(pix, 0, 0)
  })
}

// Protected retail packs. The broad face and lid share webbing anchor points;
// zipper teeth, fabric folds and woven straps stay attached in local UV space.
const palettes = [
  ['#c1c786', '#a6ad68', '#777f41', '#596431', '#384225'],
  ['#adcfc9', '#7db4aa', '#437f7a', '#325b5e', '#243c40'],
  ['#ebbe8e', '#dc965b', '#b76c3e', '#8b4c33', '#4f372c'],
  ['#c5cddd', '#94a4c2', '#647594', '#454f71', '#2b344b'],
]
function packFace(sku, face) {
  return map(sku + face, 640, 480, (ctx) => {
    const { gradient, path, rect, wash } = brushes(ctx)
    const [highlight, light, mid, shade, dark] = palettes[sku]
    const lid = face === 'top',
      side = face === 'side'
    const black = '#121817'
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    rect(
      0,
      0,
      640,
      480,
      lid
        ? gradient(0, 0, 315, 480, highlight, light, mid)
        : gradient(0, 0, 85, 480, shade, mid, mid, shade, dark),
    )
    ctx.drawImage(fibres(true), 0, 0, 640, 480)
    rect(
      0,
      0,
      640,
      480,
      gradient(0, 0, 640, 0, '#0b100c35', '#e8df9b13', '#fbffe300', '#2c27140e', '#15181245'),
    )
    rect(0, 0, 32, 480, gradient(0, 0, 32, 0, '#11190d70', '#fefbd829', '#ffffff00'))
    rect(602, 0, 38, 480, gradient(602, 0, 640, 0, '#0e130900', '#15180b60'))
    if (side) rect(0, 0, 640, 480, '#0b131c38')
    const web = (x, y, w, h) => {
      rect(x - 6, y, w + 13, h, '#11151063', 4)
      rect(
        x,
        y,
        w,
        h,
        gradient(x, y, x + w, y, '#141815', '#373a31', '#242b26', '#202521', '#0d1110'),
      )
      for (let n = 0; n < h; n += 4) rect(x, y + n, w, 1, '#abb5a840')
      for (const dx of [5, w - 6])
        for (let n = 0; n < h - 2; n += 8) rect(x + dx, y + n, 1.4, 4, '#dde6c948')
    }
    const buckle = (x, y) => {
      ctx.save()
      ctx.translate(x, y)
      rect(-38, -51, 81, 113, '#0e110e6c', 8)
      rect(
        -35,
        -55,
        70,
        108,
        gradient(-36, 0, 36, 0, '#525649', '#1b201c', '#121413', '#3c4038'),
        7,
      )
      for (const dy of [-47, 32]) rect(-29, dy, 58, 13, black, 2)
      rect(-31, -27, 62, 52, gradient(0, -27, 0, 25, '#75786c', '#373b36', '#1b201d'), 4)
      for (const dx of [-35, 24]) rect(dx, -16, 11, 32, '#0b0d0c', 5)
      for (const dy of [-54, -27, 24]) rect(-29, dy, 58, 2, '#ced0b799')
      ctx.restore()
    }
    if (lid) {
      for (const inset of [8, 12, 18]) {
        ctx.beginPath()
        ctx.roundRect(inset, inset, 640 - 2 * inset, 480 - 2 * inset, 35)
        ctx.strokeStyle = inset === 12 ? '#fcf4c78a' : '#2329147d'
        ctx.lineWidth = 2.5
        ctx.stroke()
      }
      wash([295, 236], 250, 140, '#1e210f87')
      for (const flip of [false, true]) {
        ctx.save()
        if (flip) {
          ctx.translate(640, 480)
          ctx.rotate(PI)
        }
        const strap = (t, q) => [
          145 + 350 * t - (1 - 2 * t) * q * 28,
          475 - (196 + 26 * q) * sin(t * PI) ** 0.67,
        ]
        const ribbon = [
          ...many(37, (i) => strap(i / 36, 1)),
          ...many(37, (i) => strap(1 - i / 36, -1)),
        ]
        ctx.shadowColor = '#0b100ba1'
        ctx.shadowBlur = 10
        ctx.shadowOffsetY = 7
        path(
          ribbon,
          black,
          3,
          gradient(145, 340, 480, 340, '#202820', '#373b34', '#141a17', '#2a312a', '#141512'),
        )
        ctx.shadowColor = 'transparent'
        for (const q of [-0.8, 0.8])
          path(
            many(31, (i) => strap(i / 30, q)),
            '#bbbbaa58',
            1.65,
          )
        for (let k = 1; k < 90; k++)
          path([strap(k / 90, 0.94), strap(k / 90, -0.94)], '#b7b9ae29', 1.8)
        ctx.restore()
      }
      return
    }
    rect(0, 0, 640, 18, gradient(0, 0, 0, 18, light, shade))
    rect(0, 18, 640, 19, gradient(0, 18, 0, 37, '#30372c', '#0c110f', '#393b35'))
    for (let x = 0; x < 640; x += 6) rect(x, 25, 2, 5, '#d5d9b67a')
    rect(0, 37, 640, 34, gradient(0, 37, 0, 71, '#11160f6b', '#13170c00'))
    rect(0, 460, 640, 20, gradient(0, 460, 0, 480, dark, mid, dark))
    for (const x of [16, 620]) {
      rect(x, 36, 3, 427, '#161c1285')
      rect(x + 4, 36, 1.5, 427, '#fff9c659')
    }
    if (side) {
      ctx.save()
      ctx.translate(640, 0)
      ctx.rotate(PI / 2)
      web(108, 0, 56, 640)
      ctx.scale(1, 1.28)
      buckle(136, 250)
      ctx.restore()
      return
    }
    for (const x of [145, 495]) {
      web(x - 28, 0, 56, 471)
      buckle(x, 141)
    }
    for (const x of [299, 341]) {
      rect(x - 9, 18, 18, 24, black, 4)
      rect(x - 10, 32, 20, 66, gradient(x - 10, 0, x + 10, 0, '#65675d', '#242923', '#111710'), 4)
      rect(x - 4, 40, 8, 39, black, 3)
    }
  })
}

function draw(ctx, carton, progress, angle, explode, product) {
  const {
    inside: [L, W, H],
    grid: [nx, ny, nz],
    orient: [a, b, c],
    units,
  } = carton
  const count = min(units, nx * ny * nz)
  const sku = Math.abs(Math.floor(product)) % palettes.length || 0
  const { path, gradient, rect, wash } = brushes(ctx)
  ctx.clearRect(0, 0, 1000, 750)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.imageSmoothingQuality = 'medium'
  const wide = L >= W
  const turn = wide ? 32 : 58
  const az = (clamp(turn + angle, 12, 78) * PI) / 180
  const el = (clamp(32 - (H / max(L, W)) * 10, 16, 29) * PI) / 180
  const ux = cos(az),
    uy = sin(az),
    lift = cos(el),
    slope = sin(el)
  const open = min(L, W) * 0.5
  const lip = open * 0.79,
    flapRise = open * 0.61
  const spread = clamp(explode)
  const step = count === 1 ? 0 : 1 / (count - 1 + (nx * ny === 1 ? 1.23 : 1.88))
  const flight = 1 - step * (count - 1)
  const packing = clamp(progress)
  const show = 1 - smooth(packing, 1 - flight, 1)
  const cols = min(nx, count),
    rows = min(ny, Math.ceil(count / nx)),
    layers = Math.ceil(count / (nx * ny))
  const strideX = a * (1 + 0.18 * spread),
    strideY = b * (1 + 0.18 * spread)
  const baseX = (L - a - (cols - 1) * strideX) / 2
  const baseY = (W - b - (rows - 1) * strideY) / 2
  const rise = (H * 0.48 + c * 0.62) * spread
  const gap = c * 0.29 * spread

  // Solve the framing in projected inches. Leave fixed screen-space gutters
  // for the three rulers even with a tall carton or a fully exploded stack.
  const width = L * ux + W * uy
  const depth = L * uy + W * ux
  const rim = max(open * ux, open * uy)
  const back = max(lip * ux, lip * uy) * slope + flapRise * lift
  const over = max(0, -baseX) * ux + max(0, -baseY) * uy
  const outside = max(0, -baseX) * uy + max(0, -baseY) * ux
  const apex = max(
    H * lift + back,
    (max(H + 1.15 * c * show, layers * c) + rise + gap * (layers - 1)) * lift + outside * slope,
  )
  const scale = min(792 / width, 935 / (width + 2 * max(rim, over)), 623 / (depth * slope + apex))
  const centerY = 28 + (635 - (depth * slope + apex) * scale) / 2 + apex * scale
  const point = (x, y, z) => [
    488 + scale * ((x - L / 2) * ux - (y - W / 2) * uy),
    centerY + scale * (((L - x) * uy + (W - y) * ux) * slope - z * lift),
  ]
  const floor = (x, y) => point(L / 2 + x, W / 2 + y, -0.24)
  const plane = (o, right, down, w, h, paint) => {
    ctx.save()
    ctx.transform(
      (right[0] - o[0]) / w,
      (right[1] - o[1]) / w,
      (down[0] - o[0]) / h,
      (down[1] - o[1]) / h,
      ...o,
    )
    paint()
    ctx.restore()
  }
  const text = (label, x, y, size, color) => {
    ctx.font = '600 ' + size + 'px ' + mono
    ctx.fillStyle = color
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    ctx.fillText(label, x, y)
  }
  // A quiet polar registration grid and floor shadow under the carton.
  wash([490, 392], 490, 362, '#3e958348')
  const spacing = clamp(92 / scale, 3, 18)
  const limit = spacing * 12
  for (let i = -9; i <= 9; i++) {
    const k = i * spacing
    path([floor(k, -limit), floor(k, limit)], '#abe6d62b', 1.13)
    path([floor(-limit, k), floor(limit, k)], '#abe6d62b', 1.13)
    for (let j = -8; j <= 8; j++) {
      const [x, y] = floor(k, j * spacing)
      rect(x - 1.55, y - 1.55, 3.1, 3.1, '#c4f6eb88')
    }
  }
  for (const r of [1, 1.026]) {
    if (r !== 1) ctx.setLineDash([2, 9])
    const radius = Math.hypot(L, W) * 0.65 * r
    path(
      many(129, (i) => floor(radius * cos((i * PI) / 64), radius * sin((i * PI) / 64))),
      '#c0e3d747',
      1.05,
    )
    ctx.setLineDash([])
  }
  plane(floor(0, 0), floor(L, 0), floor(0, W), 1, 1, () => wash([0, 0], 0.96, 0.96, '#000605f7'))
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  for (const [x, y] of [
    [1000, 0],
    [0, 750],
  ]) {
    const g = ctx.createLinearGradient(0, 0, x, y)
    for (const [f, v] of [
      [0, '#0000'],
      [0.16, '#000'],
      [0.84, '#000'],
      [1, '#0000'],
    ])
      g.addColorStop(f, v)
    rect(0, 0, 1000, 750, g)
  }
  ctx.restore()

  function panel(o, right, down, colors, edge, alpha = 1, flap = false) {
    const last = [right[0] + down[0] - o[0], right[1] + down[1] - o[1]]
    plane(o, right, down, 500, 280, () => {
      ctx.globalAlpha = alpha
      rect(0, 0, 500, 280, gradient(0, 0, 32, 280, ...colors))
      ctx.globalAlpha = alpha * 0.8
      ctx.drawImage(fibres(false), 0, 0, 500, 280)
      if (flap) {
        rect(0, 0, 500, 11, gradient(0, 0, 0, 11, '#78441c7a', '#82492300'))
        rect(0, 265, 500, 15, gradient(0, 265, 0, 280, '#fff6df00', '#fff6df42'))
      }
    })
    path([o, right, last, down, o], edge, flap ? 1.75 : 1.35)
    if (flap) path([down, last], shell + (alpha === 1 ? 'b8' : '74'), alpha === 1 ? 2.5 : 1.7)
  }
  const left = point(0, W, 0),
    right = point(L, 0, 0),
    origin = point(0, 0, 0)
  const leftTop = point(0, W, H),
    rightTop = point(L, 0, H),
    frontTop = point(0, 0, H),
    rearTop = point(L, W, H)
  panel(origin, right, left, ['#895234', '#5f3c25'], '#d79c68')
  panel(leftTop, rearTop, left, ['#c58a54', '#88502c', '#583821'], '#c49469')
  panel(rightTop, rearTop, right, ['#ae754a', '#854f2d', '#472e20'], '#c59468')
  panel(
    rightTop,
    rearTop,
    point(L + lip, 0, H + flapRise),
    ['#b47a47', '#d39b61', '#edbb83'],
    '#f9cc92',
    1,
    true,
  )
  panel(
    leftTop,
    rearTop,
    point(0, W + lip, H + flapRise),
    ['#cf8b50', '#edb673', '#ffdb9e'],
    '#ffdb9d',
    1,
    true,
  )

  const packs = many(count, (i) => {
    const k = Math.floor(i / (nx * ny))
    const j = Math.floor(i / nx) % ny
    return { i, k, x: baseX + (i % nx) * strideX, y: baseY + j * strideY, z: k * c }
  })
  // Orthographic far-to-near order, including partial top layers. Each
  // vertical column is packed bottom-up, never through a supporting unit.
  packs.sort((p, q) => p.k - q.k || q.y - p.y || q.x - p.x)
  for (const [index, pack] of packs.entries()) {
    const { x, y, z, k, i } = pack
    const stage = clamp((packing - index * step) / flight)
    if (stage === 0) continue
    const drop = (1 - smooth(stage)) * (H + 0.15 * c - z)
    const base = z + drop + rise + k * gap
    const pos = (u, v, q) => point(x + u * a, y + v * b, base + q * c)
    ctx.save()
    ctx.globalAlpha = smooth(stage, 0, 0.26)
    if (spread > 0) {
      ctx.setLineDash([6, 7])
      ctx.globalAlpha *= spread
      path([point(x, y, z), pos(0, 0, 0)], mint, 1.3)
      path([point(x + a, y, z), pos(1, 0, 0)], mint, 1.3)
      ctx.setLineDash([])
      ctx.globalAlpha = smooth(stage, 0, 0.26)
    }
    const front = pos(0, 0, 1),
      l = pos(0, 1, 1),
      r = pos(1, 0, 1),
      rear = pos(1, 1, 1)
    const edge = [l, rear, r, pos(1, 0, 0), pos(0, 0, 0), pos(0, 1, 0)]
    const ground = (u, v) => point(x + a * u, y + b * v, z + k * gap + (k ? rise - gap : 0))
    plane(ground(0, 0), ground(1, 0), ground(0, 1), 1, 1, () =>
      wash([0.5, 0.5], 0.92, 0.92, '#1a100bc7'),
    )
    const round = scale * min(a, b, c) * 0.093
    const towards = (p, q) => {
      const f = round / Math.hypot(q[0] - p[0], q[1] - p[1])
      return [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]
    }
    ctx.beginPath()
    edge.forEach((p, index) => {
      const before = towards(p, edge[(index + 5) % 6]),
        after = towards(p, edge[(index + 1) % 6])
      if (index) ctx.lineTo(...before)
      else ctx.moveTo(...before)
      ctx.quadraticCurveTo(...p, ...after)
    })
    ctx.closePath()
    ctx.fillStyle = '#26352a'
    ctx.fill()
    ctx.strokeStyle = '#101607bd'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.clip()
    const face = (o, u, v, kind) => {
      plane(o, u, v, 640, 480, () => {
        ctx.drawImage(packFace(sku, kind), 0, 0)
        if (kind === 'front') {
          // Numbered stock patch is attached to the most visible vertical
          // face, so stacked units can still be counted from the bottom.
          rect(224, 210, 195, 163, '#070f0b50', 12)
          rect(220, 204, 195, 163, '#fff7dd', 9)
          text(String(i + 1).padStart(2, '0'), 318, 269, 113, '#182820')
          for (let j = 0; j < 32; j++)
            rect(237 + 5 * j, 328, j % 4 === 0 ? 4 : j % 3 === 0 ? 1.5 : 2.6, 24, '#26312a')
        }
      })
    }
    face(l, front, pos(0, 1, 0), wide ? 'side' : 'front')
    face(front, r, pos(0, 0, 0), wide ? 'front' : 'side')
    if (wide) face(l, rear, front, 'top')
    else face(rear, r, l, 'top')
    path([l, front, r], '#fff6cb99', 2)
    path([front, pos(0, 0, 0)], '#e7eec356', 1.6)
    ctx.restore()
  }

  // The front pair of flaps and walls remain translucent. Only the folded
  // board edges are solid, leaving every row and level visible at rest.
  const cut = ['#fac38c', '#a1613b']
  panel(leftTop, frontTop, left, cut, '#f6daaba8', 0.09)
  panel(frontTop, rightTop, origin, cut, '#fff1c5c9', 0.075)
  path([left, origin, right], '#875430', 8)
  path([left, origin, right], '#ffcf91', 4)
  path([left, leftTop, frontTop, rightTop, right], '#ffda9dd9', 2.4)
  path([origin, frontTop], '#ffe1acce', 2)
  // Keep the two near leaves below the rim but above the numbered patches,
  // even on wide, shallow cartons. The far leaves remain fully opaque.
  const nearHeight = (dir) =>
    H + max(0, open * dir * slope - min(0.18 * c * lift, 0.18 * open)) / lift
  panel(
    leftTop,
    frontTop,
    point(-open, W, nearHeight(uy)),
    ['#e6a460', '#ffd89b'],
    '#f0c5848c',
    0.105,
    true,
  )
  panel(
    frontTop,
    rightTop,
    point(0, -open, nearHeight(ux)),
    ['#f2b36c', '#ffcf89'],
    '#f9ca8d8a',
    0.115,
    true,
  )

  function measure(start, end, dx, dy, value) {
    const x = end[0] - start[0],
      y = end[1] - start[1],
      span = Math.hypot(x, y)
    const at = (f, offset = 0) => [
      start[0] + dx + f * x + (offset * y) / span,
      start[1] + dy + f * y - (offset * x) / span,
    ]
    const number = Number(value.toFixed(2)) + '″'
    const size = number.length > 5 ? 29 : 33
    ctx.font = '600 ' + size + 'px ' + mono
    const half = ctx.measureText(number).width * 0.5
    const gap = min(0.44, (half + 12) / span)
    for (const i of [0, 1]) {
      const [u, v] = at(i)
      path([i ? end : start, at(i)], '#b4ded16b', 1.5)
      rect(u - 3.4, v - 3.4, 6.8, 6.8, mint, 3.4)
    }
    path([at(0), at(0.5 - gap)], mint, 1.6)
    path([at(0.5 + gap), at(1)], mint, 1.6)
    const every = max(1, Math.ceil((value * 5) / span))
    for (let tick = every; tick < value; tick += every) {
      const u = tick / value
      if (Math.abs(u - 0.5) < gap) continue
      path([at(u), at(u, tick % 4 ? 5 : 10)], '#bceadbc2', 1.35)
    }
    ctx.save()
    ctx.shadowColor = '#041916'
    ctx.shadowBlur = 7
    const [tx, ty] = at(0.5)
    const labelX = clamp(tx, half + 12, 988 - half)
    wash([labelX, ty], half + 25, 29, '#041916e6')
    text(number, labelX, ty, size, chalk)
    ctx.restore()
  }
  measure(left, origin, -44, 48, W)
  measure(origin, right, 30, 55, L)
  measure(rightTop, right, 61, 0, H)
}

export function PackModel({
  carton,
  progress = 1,
  angle = 0,
  explode = 0,
  product = 0,
  className = '',
}) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const ctx = ref.current.getContext('2d')
    ctx.setTransform(1.6, 0, 0, 1.6, 0, 0)
    draw(ctx, carton, progress, angle, explode, product)
  }, [carton, progress, angle, explode, product])
  return (
    <canvas
      ref={ref}
      width={1600}
      height={1200}
      className={className}
      style={{ width: '100%', height: 'auto' }}
      role="img"
      aria-label={
        carton.units +
        ' protected ' +
        (carton.units === 1 ? 'item' : 'items') +
        ' in a ' +
        carton.inside.join(' × ') +
        ' inch carton'
      }
    />
  )
}
