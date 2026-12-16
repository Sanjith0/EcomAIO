import React, { useLayoutEffect, useRef } from 'react'
import { cartonWave } from './cartonWave.js'

const { min, max, sin, cos, PI } = Math
const clamp = (n, a = 0, b = 1) => min(b, max(a, n))
const smooth = (n, a = 0, b = 1) => {
  const u = clamp((n - a) / (b - a))
  return u * u * (3 - 2 * u)
}
const many = (n, fn) => Array.from({ length: n }, (_, i) => fn(i))
const chalk = '#263438'
const mint = '#087c79'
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

// A separable penumbra texture, projected like a physical footprint. Three
// progressively tighter prints give the contact edge and the soft cast shadow
// without rebuilding canvas blur filters every time the camera turns.
function shadowMap() {
  return map('shadow', 192, 192, (ctx) => {
    const falloff = (v) => smooth(min(v, 192 - v), 0, 57)
    const image = ctx.createImageData(192, 192)
    for (let y = 0; y < 192; y++)
      for (let x = 0; x < 192; x++) {
        const i = (y * 192 + x) * 4
        image.data[i] = 35
        image.data[i + 1] = 44
        image.data[i + 2] = 47
        image.data[i + 3] = 255 * falloff(x) * falloff(y)
      }
    ctx.putImageData(image, 0, 0)
  })
}

function cardboard(colors, flap) {
  return map('card' + colors.join(''), 500, 280, (ctx) => {
    const { rect, gradient } = brushes(ctx)
    rect(0, 0, 500, 280, gradient(0, 0, 30, 280, ...colors))
    ctx.globalAlpha = 0.77
    ctx.drawImage(fibres(false), 0, 0, 500, 280)
    if (!flap) return
    rect(0, 0, 500, 19, gradient(0, 0, 0, 19, '#6b3a168c', '#82492300'))
    rect(0, 249, 500, 31, gradient(0, 249, 0, 280, '#fff6df00', '#fff6df38'))
  })
}

// Protected retail packs. The broad face and lid share webbing anchor points;
// zipper teeth, fabric folds and woven straps stay attached in local UV space.
const palettes = [
  ['#b8bc87', '#9a9f62', '#737943', '#51582e', '#303822'],
  ['#f7bd88', '#e57d40', '#c65520', '#9d3e16', '#592816'],
  ['#eee3cd', '#decaac', '#c0a47e', '#937754', '#4c4134'],
  ['#9da78d', '#798969', '#435540', '#2a3d33', '#1b2b23'],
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
    if (side) rect(0, 0, 640, 480, '#0b131c42')
    rect(0, 0, 640, 480, gradient(0, 0, 0, 480, '#fffdeb1a', '#ffffff00', '#100e0921'))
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

// A physical section through the closed carton, on the same axes as its
// rulers. The near two edges of the section sit on the visible cutaway.
function section(ctx, point, [L, W, H], axis, t, color, opacity) {
  const { path, gradient } = brushes(ctx)
  const slice = (u, v) => {
    if (axis === 0) return point(L * t, W * u, H * v)
    if (axis === 1) return point(L * u, W * (1 - t), H * v)
    return point(L * u, W * v, H * t)
  }
  const front = slice(0, 0),
    a = slice(1, 0),
    far = slice(1, 1),
    b = slice(0, 1)
  const corners = [front, a, far, b]
  ctx.save()
  ctx.globalAlpha = opacity
  path(
    corners,
    color + 'a0',
    2,
    gradient(...front, ...far, color + '64', color + '25', '#ffffff40'),
  )
  // Choose a fixed grid in world space so no lines appear or disappear on turn.
  const grid = (width, height) => {
    const step = max(width, height) / 8
    const lines = (n, line) => {
      const divisions = max(2, Math.round(n / step))
      for (let i = 1; i < divisions; i++) path(line(i / divisions), '#dfffffaf', 1.55)
    }
    lines(width, (u) => [slice(u, 0), slice(u, 1)])
    lines(height, (v) => [slice(0, v), slice(1, v)])
  }
  grid(axis === 0 ? W : L, axis === 2 ? W : H)
  const rim = axis === 2 ? [a, front, b] : [a, front, b, far]
  path(rim, color + '47', 14)
  path(rim, color, 6.5)
  path(rim, '#ffffff', 2.1)
  ctx.restore()
}

// Billing occupies the same floor as the physical box. Draw only the visible
// edges of a closed volume, not the rear edges through the product.
function envelope(ctx, point, [L, W, H], dx, dy, alpha) {
  const { path } = brushes(ctx)
  const plane = (z) => [
    point(dx, dy, z),
    point(dx + L, dy, z),
    point(dx + L, dy + W, z),
    point(dx, dy + W, z),
  ]
  const top = plane(H),
    base = plane(0)
  ctx.save()
  ctx.globalAlpha = alpha
  path(top, null, 0, '#53c7c31a')
  ctx.setLineDash([12, 9])
  const edge = (pts) => {
    path(pts, '#ffffffbd', 5.6)
    path(pts, '#209993e0', 3.25)
  }
  edge([...top, top[0]])
  edge([top[3], base[3], base[0], base[1], top[1]])
  edge([top[0], base[0]])
  ctx.restore()
}

function draw(ctx, carton, progress, angle, explode, product, mesh, edgeFee, scan, billingSize) {
  const {
    inside: [L, W, H],
    grid: [nx, ny, nz],
    orient: [a, b, c],
    units,
  } = carton
  const count = min(units, nx * ny * nz)
  const sku = Math.abs(Math.floor(product)) % palettes.length || 0
  const { path, rect } = brushes(ctx)
  ctx.clearRect(0, 0, 1000, 750)
  ctx.lineCap = ctx.lineJoin = 'round'
  ctx.imageSmoothingQuality = 'low'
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
  const [thickness, breadth, length] = [a, b, c].sort((u, v) => u - v)
  const strideX = a * (1 + 0.18 * spread),
    strideY = b * (1 + 0.18 * spread)
  const baseX = (L - a - (cols - 1) * strideX) / 2
  const baseY = (W - b - (rows - 1) * strideY) / 2
  const clearance = max(0, min(L - cols * a, W - rows * b, H - layers * c) / 2)
  const pad = clamp(carton.pad ?? 0, 0, clearance)
  const rise = (H + 0.15 * c - pad) * spread
  const gap = c * 0.29 * spread

  // Solve the framing in projected inches. Leave fixed screen-space gutters
  // for the three rulers even with a tall carton or a fully exploded stack.
  const width = L * ux + W * uy
  const depth = L * uy + W * ux
  const extraX = billingSize ? (billingSize[0] - L) / 2 : 0
  const extraY = billingSize ? (billingSize[1] - W) / 2 : 0
  const extraWidth = extraX * ux + extraY * uy
  const extraDrop = (extraX * uy + extraY * ux) * slope
  const back = max(lip * ux, lip * uy) * slope + flapRise * lift
  const over = max(0, -baseX) * ux + max(0, -baseY) * uy
  const outside = max(0, -baseX) * uy + max(0, -baseY) * ux
  const apex = max(
    billingSize ? billingSize[2] * lift + extraDrop : 0,
    H * lift + back,
    (max(H + 1.15 * c * show, layers * c) + rise + gap * (layers - 1)) * lift + outside * slope,
  )
  const dimension = (value) => {
    const number = Number(value.toFixed(2)) + '″'
    const size = number.length > 5 ? 30 : 34
    ctx.font = '600 ' + size + 'px ' + mono
    return { value, number, size, half: ctx.measureText(number).width * 0.5 }
  }
  const heightMark = dimension(H)
  const nearLeft = max(open * ux, lip * uy, over, extraWidth)
  const nearRight = max(open * uy, lip * ux, over, extraWidth)
  const safeRight = 963 - 2 * heightMark.half
  const scale = min(
    792 / width,
    464 / (width / 2 + nearLeft),
    (safeRight - 24) / (width + nearLeft + nearRight),
    (safeRight - 78) / (width + nearRight),
    623 / (depth * slope + apex + extraDrop),
  )
  const centerX = min(488, safeRight - (width / 2 + nearRight) * scale)
  const centerY = 28 + (635 - (depth * slope + apex + extraDrop) * scale) / 2 + apex * scale
  const point = (x, y, z) => {
    const projected = [
      centerX + scale * ((x - L / 2) * ux - (y - W / 2) * uy),
      centerY + scale * (((L - x) * uy + (W - y) * ux) * slope - z * lift),
    ]
    if (mesh) projected.world = [x, y, z]
    return projected
  }
  const floor = (x, y) => point(L / 2 + x, W / 2 + y, -3 / scale)
  const surface = mesh
    ? cartonWave(ctx, mesh, carton.inside, scale, H + flapRise, apex / lift)
    : (o, u, v, kind, material) => material()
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
  const guides = 1 - smooth(mesh, 0.02, 0.32)
  if (guides) {
    ctx.save()
    const spacing = 49 / scale
    ctx.fillStyle = '#3e7779'
    for (let i = -13; i <= 13; i++)
      for (let j = -13; j <= 13; j++) {
        const [x, y] = floor(i * spacing, j * spacing)
        const r = Math.hypot((x - 494) / 490, (y - centerY + 28) / 255)
        if (r > 1 || y >= 750) continue
        ctx.globalAlpha = guides * 0.32 * (1 - smooth(r, 0.53, 1)) * smooth(750 - y, 0, 74)
        ctx.beginPath()
        ctx.arc(x, y, 1.52, 0, PI * 2)
        ctx.fill()
      }
    ctx.restore()
  }
  plane(floor(0, 0), floor(L, 0), floor(0, W), 1, 1, () => {
    for (const [size, alpha, shift] of [
      [2, 0.13, 0.06],
      [1.53, 0.2, 0.015],
      [1.25, 0.37, 0],
    ]) {
      ctx.globalAlpha = alpha * (1 - 0.8 * mesh)
      const extent = min(size, (2 * centerX - 20) / (scale * width) - shift * 2)
      ctx.drawImage(shadowMap(), -extent / 2 - shift, -extent / 2 + shift / 2, extent, extent)
    }
  })

  function panel(o, right, down, colors, edge, kind, alpha = 1) {
    const last = [right[0] + down[0] - o[0], right[1] + down[1] - o[1]]
    const flap = kind === 'leaf' || kind === 'fold'
    surface(o, right, down, kind, () => {
      plane(o, right, down, 500, 280, () => {
        ctx.globalAlpha = alpha
        ctx.drawImage(cardboard(colors, flap), 0, 0)
      })
      path([o, right, last, down, o], edge, flap ? 1.65 : 1.3)
      if (flap) {
        path([down, last], alpha === 1 ? '#9c612f' : '#a77948ba', 3.1)
        path([down, last], '#ffdead', 1.58)
        path([o, right], '#ffe5b7ee', 2)
      } else if (kind === 'wall') {
        // Shallow, intact lower rail and a thin cut edge on each upright.
        path([o, down, last, right], '#965f30ca', 3.8)
        path([o, down, last, right], '#ffe6bd', 1.9)
        path([down, last], '#825224', 9)
        path([down, last], '#e4aa69', 6)
        path(
          [
            [down[0], down[1] - 2],
            [last[0], last[1] - 2],
          ],
          '#ffdfab',
          2,
        )
      }
    })
  }
  const left = point(0, W, 0),
    right = point(L, 0, 0),
    origin = point(0, 0, 0)
  const leftTop = point(0, W, H),
    rightTop = point(L, 0, H),
    frontTop = point(0, 0, H),
    rearTop = point(L, W, H)
  panel(origin, right, left, ['#b47742', '#744c2c'], '#ad7447', 'inner')
  panel(leftTop, rearTop, left, ['#c78f5d', '#a26739', '#714626'], '#915b30', 'inner')
  panel(rightTop, rearTop, right, ['#b37a4b', '#8f542d', '#583623'], '#95592e', 'inner')
  panel(
    rightTop,
    rearTop,
    point(L + lip, 0, H + flapRise),
    ['#a66637', '#cd925a', '#dfab72'],
    '#a8733d',
    'leaf',
  )
  panel(
    leftTop,
    rearTop,
    point(0, W + lip, H + flapRise),
    ['#c7854a', '#e4ae71', '#efc489'],
    '#b87937',
    'leaf',
  )
  if (pad > 0) {
    const top = point(0, 0, pad)
    const foam = ['#fffdf4', '#e0d9c8']
    panel(top, point(L, 0, pad), point(0, W, pad), foam, '#cdc5b0', 'inner')
    panel(point(0, W, pad), top, left, foam, '#c8bfaa', 'inner')
    panel(top, point(L, 0, pad), origin, foam, '#dad1bf', 'inner')
  }

  const packs = many(count, (i) => {
    const k = Math.floor(i / (nx * ny))
    const j = Math.floor(i / nx) % ny
    return { i, k, x: baseX + (i % nx) * strideX, y: baseY + j * strideY, z: pad + k * c }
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
    const homeX = (L - a * cols) / 2 + (i % nx) * a
    const homeY = (W - b * rows) / 2 + (Math.floor(i / nx) % ny) * b
    ctx.save()
    ctx.globalAlpha = smooth(stage, 0, 0.26)
    if (spread > 0 && guides) {
      ctx.setLineDash([6, 7])
      ctx.globalAlpha *= spread * guides * 0.58
      path([point(homeX, homeY, z), pos(0, 0, 0)], mint, 1.3)
      path([point(homeX + a, homeY, z), pos(1, 0, 0)], mint, 1.3)
      ctx.setLineDash([])
      ctx.globalAlpha = smooth(stage, 0, 0.26)
    }
    const front = pos(0, 0, 1),
      l = pos(0, 1, 1),
      r = pos(1, 0, 1),
      rear = pos(1, 1, 1)
    const edge = [l, rear, r, pos(1, 0, 0), pos(0, 0, 0), pos(0, 1, 0)]
    const ground = (u, v) =>
      point((k ? x : homeX) + a * u, (k ? y : homeY) + b * v, z + k * gap + (k ? rise - gap : 0))
    if (guides)
      plane(ground(0, 0), ground(1, 0), ground(0, 1), 1, 1, () => {
        ctx.globalAlpha *= guides * (0.48 - spread * 0.29)
        ctx.drawImage(shadowMap(), -0.15, -0.15, 1.3, 1.3)
      })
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
    ctx.clip()
    // Follow the physical orientation of the stock, including on its side.
    // The inventory tag stays upright on the broad visible carton face.
    const face = (o, u, v, normal, across, label, top = false) => {
      const kind = normal === thickness ? 'top' : normal === breadth ? 'front' : 'side'
      const flip = across !== (kind === 'side' ? breadth : length)
      surface(o, u, v, top ? 'lid' : 'pack', () => {
        const end = [u[0] + v[0] - o[0], u[1] + v[1] - o[1]]
        plane(o, u, v, 640, 480, () => {
          ctx.save()
          // If the narrow axis points along Y, the lid is at the far
          // end of this UV axis. Turn the adjoining zippers towards it.
          if (b === thickness && kind !== 'top') {
            if (top) ctx.transform(-1, 0, 0, -1, 640, 480)
            else ctx.transform(0, 480 / 640, -640 / 480, 0, 640, 0)
          } else if (flip) ctx.transform(0, -480 / 640, 640 / 480, 0, 0, 480)
          ctx.drawImage(packFace(sku, kind), 0, 0)
          ctx.restore()
          if (top) rect(0, 0, 640, 480, '#fffbde16')
          if (label) {
            rect(224, 210, 195, 163, '#070f0b50', 12)
            rect(220, 204, 195, 163, '#fffef6', 9)
            text(String(i + 1).padStart(2, '0'), 318, 269, 113, '#182820')
            for (let j = 0; j < 32; j++)
              rect(237 + 5 * j, 328, j % 4 === 0 ? 4 : j % 3 === 0 ? 1.5 : 2.6, 24, '#26312a')
          }
        })
        path([v, o, u], top ? '#fff6cb8c' : '#e7eec356', 1.65)
        path([v, end, u], top ? '#fff6cb80' : '#1b1a118e', 2)
      })
    }
    face(l, front, pos(0, 1, 0), a, b, !wide)
    face(front, r, pos(0, 0, 0), b, a, wide)
    face(l, rear, front, c, a, false, true)
    ctx.restore()
  }

  // The front pair of flaps and walls remain translucent. Only the folded
  // board edges are solid, leaving every row and level visible at rest.
  const cut = ['#f5cc90', '#ba824a']
  panel(leftTop, frontTop, left, cut, '#cc9056', 'wall', 0.065)
  panel(frontTop, rightTop, origin, cut, '#d2954f', 'wall', 0.055)
  // Keep the two near leaves below the rim but above the numbered patches,
  // even on wide, shallow cartons. The far leaves remain fully opaque.
  const nearHeight = (dir) =>
    H + max(0, open * dir * slope - min(0.18 * c * lift, 0.18 * open)) / lift
  panel(
    leftTop,
    frontTop,
    point(-open, W, nearHeight(uy)),
    ['#ce8747', '#eab270'],
    '#ab6a2caa',
    'fold',
    0.23,
  )
  panel(
    frontTop,
    rightTop,
    point(0, -open, nearHeight(ux)),
    ['#e6ae6e', '#efb971'],
    '#a86c36a6',
    'fold',
    0.205,
  )

  if (billingSize && guides) envelope(ctx, point, billingSize, -extraX, -extraY, guides)
  const extents = carton.outside ?? carton.inside
  const longest = max(...extents)
  const axis = extents.indexOf(longest)
  const fee = edgeFee > 0
  const accent = fee ? '#c06a0c' : '#058369'
  const opacity = scan == null ? 0 : smooth(scan, 0, 0.16) * (1 - smooth(scan, 0.8, 1))
  if (opacity) section(ctx, point, carton.inside, axis, scan, fee ? '#eb9527' : '#0abbab', opacity)
  if (!guides) return
  function measure(index, start, end, dx, dy, { value, number, size, half }) {
    const featured = edgeFee != null && extents[index] === longest
    const ink = featured ? accent : '#495c60'
    const x = end[0] - start[0],
      y = end[1] - start[1],
      span = Math.hypot(x, y)
    const at = (f, offset = 0) => [
      start[0] + dx + f * x + (offset * y) / span,
      start[1] + dy + f * y - (offset * x) / span,
    ]
    if (x) {
      const space = half + 12 - (dy - 20) * Math.abs(x / y)
      dx = Math.sign(dx) * max(Math.abs(dx), space)
    }
    const gap = ((Math.abs(x) * half + Math.abs(y) * 17) / span + 10) / span
    // Slide short labels out along the ruler normal, without jumping to
    // a different position when a projected edge turns nearly end-on.
    const short = smooth(gap, 0.32, 0.43)
    const reach = (Math.abs(y) * half + Math.abs(x) * 18) / span + 13
    if (x) dy -= (dy - 29) * short
    else dx -= half * short
    // The billed near corner moves both down and sideways. Use its outward
    // offset to clear oblique edges without rotating the physical labels.
    if (billingSize && x) {
      const shift = (extraY * uy - extraX * ux) * scale
      dx += index === 0 ? max(0, shift) : min(0, shift)
      dy += extraDrop * scale
    }
    const space = gap * (1 - smooth(short, 0.89, 1))
    if (featured) {
      for (const [from, to] of [
        [0, 0.5 - space],
        [0.5 + space, 1],
      ]) {
        path([at(from), at(to), at(to, x ? 15 : -15), at(from, x ? 15 : -15)], null, 0, ink + '1f')
      }
    }
    for (const i of [0, 1]) {
      const [u, v] = at(i)
      path([i ? end : start, at(i)], featured ? ink + '97' : '#819597b3', featured ? 2 : 1.45)
      if (featured) {
        path([at(i, -9), at(i, 9)], ink, 4)
      } else rect(u - 3.7, v - 3.7, 7.4, 7.4, mint, 3.7)
    }
    path([at(0), at(0.5 - space)], ink, featured ? 4 : 1.65)
    path([at(0.5 + space), at(1)], ink, featured ? 4 : 1.65)
    const every = max(1, Math.ceil((value * (featured ? 9 : 5)) / span))
    for (let tick = every; tick < value; tick += every) {
      const u = tick / value
      if (Math.abs(u - 0.5) < space) continue
      const length = featured ? (tick % 4 ? 8 : 15) : tick % 4 ? 5 : 10
      path([at(u), at(u, (x ? 1 : -1) * length)], featured ? ink : '#4b696a', featured ? 2.3 : 1.45)
    }
    if (featured && opacity && index === axis) {
      const f = index === 2 ? 1 - scan : scan
      const visible = smooth(Math.abs(f - 0.5) - space, 0, 0.05)
      if (visible) {
        ctx.save()
        ctx.globalAlpha *= opacity * visible
        path([at(f, -10), at(f, 10)], '#ffffff', 10)
        path([at(f, -10), at(f, 10)], ink, 6)
        ctx.restore()
      }
    }
    ctx.save()
    const [tx, ty] = at(0.5, x ? -reach * short : (half + 12) * short)
    const labelX = clamp(tx, half + 12, 988 - half)
    const edge = x && Math.abs(labelX - tx) > 1
    const labelY = min(723, edge ? max(start[1], end[1]) + dy + 28 : ty)
    text(number, labelX, labelY, size, featured ? (fee ? '#a85602' : '#006f58') : chalk)
    ctx.restore()
  }
  ctx.save()
  ctx.globalAlpha = guides
  measure(1, left, origin, -46, 44, dimension(W))
  measure(0, origin, right, 38, 49, dimension(L))
  measure(2, rightTop, right, max(72, nearRight * scale + heightMark.half + 12), 0, heightMark)
  ctx.restore()
}

export function PackModel({
  carton,
  progress = 1,
  angle = 0,
  explode = 0,
  mesh = 0,
  edgeFee = null,
  scan = null,
  billingSize = null,
  product = 0,
  className = '',
}) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const ctx = ref.current.getContext('2d')
    ctx.setTransform(1.6, 0, 0, 1.6, 0, 0)
    draw(ctx, carton, progress, angle, explode, product, clamp(mesh), edgeFee, scan, billingSize)
  }, [carton, progress, angle, explode, product, mesh, edgeFee, scan, billingSize])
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
