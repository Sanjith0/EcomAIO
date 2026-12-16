import React, { memo, useEffect, useRef } from 'react'

// A folded globe and a twisted loop, built from ribbons of evenly spaced dots.
// Projection is purely illustrative; no customer data enters the renderer.
const turn = 2 * Math.PI
const rings = Array.from({ length: 18 }, (_, i) => (i + 0.5) / 18)

function draw(ctx, buyer, phase) {
  const points = []
  const tilt = (buyer ? 0.46 : 0.31) + 0.13 * Math.sin(phase)
  const cos = Math.cos(tilt),
    sin = Math.sin(tilt)
  for (const v of rings) {
    const lat = Math.acos(2 * v - 1)
    for (let i = 0; i < 48; i++) {
      const a = turn * (i / 48 + 0.12 * v) + phase * 0.18
      const wave = Math.sin(3 * a - phase)
      let x, y, z
      if (buyer) {
        const theta = turn * v + 2 * a - 0.6 * phase
        const tube = 31 + 4 * wave
        const radius = 60 + tube * Math.cos(theta) + 4 * Math.sin(4 * a)
        x = radius * Math.cos(a)
        y = radius * Math.sin(a)
        z = tube * Math.sin(theta) + wave * 16
      } else {
        const radius = 85 + 7 * Math.cos(3 * lat + a + phase) + 5 * wave
        const angle = lat + 0.15 * Math.sin(2 * a + 4 * lat + phase) * Math.sin(lat)
        x = radius * Math.sin(angle) * Math.cos(a)
        y = radius * Math.cos(angle)
        z = radius * Math.sin(angle) * Math.sin(a)
      }
      const height = y * cos - z * sin
      const depth = Math.min(1, Math.max(0, 0.5 + (z * cos + y * sin) / (buyer ? 128 : 185)))
      points.push([x, height, depth])
    }
  }
  ctx.clearRect(-108, -108, 216, 216)
  ctx.fillStyle = buyer ? '#182729' : '#196d76'
  points.sort((a, b) => a[2] - b[2])
  for (const [x, y, d] of points) {
    ctx.globalAlpha = 0.17 + 0.83 * d * d
    ctx.beginPath()
    ctx.arc(x, y, 0.89 + 1.74 * d, 0, turn)
    ctx.fill()
  }
}

export const BudgetCloud = memo(function BudgetCloud({ buyer, share, moving }) {
  const canvas = useRef(null)
  const angle = useRef(0)
  useEffect(() => {
    const ctx = canvas.current.getContext('2d')
    if (!ctx) return
    ctx.setTransform(2, 0, 0, 2, 216, 216)
    ctx.rotate(buyer ? 0.52 : -0.59)
    const paint = () => draw(ctx, buyer, angle.current)
    paint()
    if (!moving) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)')
    let last = 0,
      frame = null,
      visible = true
    function tick(now) {
      if (now - last >= 33) {
        angle.current += Math.min(now - last, 60) * 0.00065
        last = now
        paint()
      }
      frame = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(frame)
      if (visible && !reduce.matches) frame = requestAnimationFrame(tick)
    }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    observer.observe(canvas.current)
    reduce.addEventListener('change', sync)
    sync()
    return () => {
      observer.disconnect()
      reduce.removeEventListener('change', sync)
      cancelAnimationFrame(frame)
    }
  }, [buyer, moving])
  return (
    <canvas
      ref={canvas}
      className="aud-cloud"
      width="432"
      height="432"
      aria-hidden="true"
      style={{ transform: 'scale(' + Math.sqrt(share / 90) + ')' }}
    />
  )
})
