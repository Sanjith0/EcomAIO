// Every panel supplies its origin and two axes in both projected and physical
// coordinates. Intersect a moving corrugated plane with each panel in inches:
// the same level set cuts the material and drives the motion of its samples.
const { abs, sin, cos, min, max, hypot, round, PI } = Math
const unit = (x) => max(0, min(1, x))
const ease = (x) => {
  const f = unit(x)
  return f * f * (3 - 2 * f)
}

const tones = Array.from({ length: 32 }, (_, index) => {
  const f = index / 31
  return 'hsl(' + (186 - 15 * f) + ' 59% ' + (22 + 36 * f) + '%)'
})

export function cartonWave(ctx, mesh, [length, width, height], scale, rim, apex) {
  // Do not quantize the number of points from the projected area: the
  // lattice must stay identical throughout a camera turn or a product lift.
  const pitch = max(length, width, height) / 32
  const radius = min(4.55, max(2.12, pitch * scale * 0.235))
  const top = max(rim, apex * 0.88)
  const sweep = 1.73 - 1.88 * mesh
  const strength = ease((1 - mesh) / 0.18) * ease(mesh / 0.13)
  const wave = (z) => {
    const f = z / top
    return 0.65 * f + 0.083 * sin(7.9 * f + 4 * mesh) + 0.032 * cos(14 * f - 3.7 * mesh)
  }

  return function surface(o, right, down, kind, material) {
    const [x, y, z] = o.world
    const dx = right.world[0] - x,
      dy = right.world[1] - y
    const vx = down.world[0] - x,
      vy = down.world[1] - y,
      vz = down.world[2] - z
    const ax = right[0] - o[0],
      ay = right[1] - o[1],
      bx = down[0] - o[0],
      by = down[1] - o[1]
    const horizontal = (a, b) => (0.51 * a) / length - (0.29 * b) / width
    const start = horizontal(x, y) + 0.29 - sweep
    const uStep = horizontal(dx, dy)
    const vStep = horizontal(vx, vy)
    const row = (v) => start + vStep * v + wave(z + v * vz)

    if (mesh < 1) {
      // All the top edges have constant Z. At a given height the moving
      // front intersects a face exactly once, even on a lifted flap.
      const linear = vStep + (0.65 * vz) / top
      const constant = start + (0.65 * z) / top
      const lo = constant + min(0, uStep) + min(0, linear) - 0.115
      const hi = constant + max(0, uStep) + max(0, linear) + 0.115
      if (hi < -0.1) return material()
      if (lo < 0.04) {
        ctx.save()
        ctx.beginPath()
        const steps = vz ? 54 : 1
        const line = (u, v) => ctx.lineTo(o[0] + u * ax + v * bx, o[1] + u * ay + v * by)
        const side = uStep > 0 ? -2 : 3
        line(side, -0.4)
        for (let i = 0; i <= steps; i++) {
          const v = -0.4 + (1.8 * i) / steps
          line(max(-2, min(3, -row(v) / uStep)), v)
        }
        line(side, 1.4)
        ctx.closePath()
        ctx.clip()
        material()
        ctx.restore()
      }
    }

    const pack = kind === 'pack',
      lid = kind === 'lid',
      inner = kind === 'inner',
      fold = kind === 'fold'
    const full = kind === 'wall' || kind === 'leaf'
    const cols = max(2, round(hypot(dx, dy) / pitch))
    const run = fold ? hypot(vx, vy) * 0.53 : hypot(vx, vy, vz)
    const rows = max(2, round(run / pitch))
    const layer = pack
      ? ease((z - height) / (0.29 * height))
      : ease((z - height * 0.73) / (0.27 * height))
    const faceLight = dx ? 0.39 : 0.09
    const r = radius * (inner ? 0.68 : lid ? 0.83 : fold ? 0.74 : pack ? 0.64 + 0.36 * layer : 1)
    const alpha = ctx.globalAlpha
    const groups = []
    const dab = (x, y, s, tone) => {
      const index = round(tone * 31)
      const group = (groups[index] ??= new Path2D())
      group.moveTo(x + s, y)
      group.arc(x, y, s, 0, 2 * PI)
    }
    ctx.globalAlpha *= inner
      ? 0.1
      : pack
        ? 0.38 + 0.59 * layer
        : lid
          ? 0.21 + 0.69 * layer
          : fold
            ? 0.82
            : 1
    for (let j = 0; j <= rows; j++) {
      const v = j / rows
      const offset = row(v)
      if (offset + max(uStep, 0) < -0.1) continue
      const level = (z + v * vz) / top
      const heightLight = level * 0.22
      const y0 = o[1] + v * by
      const x0 = o[0] + v * bx
      for (let i = 0; i <= cols; i++) {
        const u = i / cols
        const dist = offset + uStep * u
        if (dist < -0.09) continue
        const edge = i === 0 || j === 0 || i === cols || j === rows
        const seam = pack && (j === 1 || abs(abs(u - 0.5) - 0.27) < 0.042)
        const arc = lid && abs(abs(v - 0.5) - 0.42 + 0.37 * sin(u * PI)) < 0.06
        if (pack && !edge && !seam && !layer) continue
        if (inner && !edge && (i % 2 || j % 2)) continue
        const sx = x0 + u * ax
        const sy = y0 + u * ay
        const pulse = ease(1 - abs(dist - 0.04) / 0.23) * strength
        const release = ease((dist + 0.09) / 0.12)
        const phase = sx * 0.018 + sy * 0.013 - level * 4.3 + mesh * 12
        const ripple = sin(phase)
        const tilt = cos(phase * 0.69 + level * 5.3)
        const light = faceLight + heightLight + 0.16 * ripple + 0.11 * tilt + pulse * 0.3
        const tint = unit(light + (edge ? -0.09 : 0.08) + (arc || seam ? -0.25 : 0))
        const visible = pack && !edge && !seam ? layer : 1
        const size =
          r *
          visible *
          release *
          (1 + (edge ? 0.13 : 0) + (arc || seam ? 0.27 : 0) + 0.12 * ripple + pulse * 0.33)
        const drift = min(mesh * 4.8 + pulse * 14, sx - 8, 992 - sx, sy - 8)
        const px = sx + drift * ripple
        const py = sy - drift * tilt
        dab(px, py, size, tint)
        // A second, finer sheet lives just behind the wave. The dots converge
        // onto their own material positions, then disappear inside the solid.
        if (pulse && (full || lid || fold)) {
          dab(sx + pulse * 6 * tilt, sy + pulse * 7 * ripple, size * pulse * 0.56, 0.89)
        }
      }
    }
    groups.forEach((group, i) => {
      ctx.fillStyle = tones[i]
      ctx.fill(group)
    })
    ctx.globalAlpha = alpha
  }
}
