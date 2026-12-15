import React, { useLayoutEffect, useRef } from 'react'
import { POINTER, position, trail, tether, declutter } from '../studio/liveswarm.js'
import './swarm.css'

// A local adaptation of the Liveswarm overlay. Only the animated pointers are
// simulated. The elements under them are the real order, rate and draft rows.
// Anchor to their current dimensions, not fixed coordinates on a video stage.
const palette = ['#2077d3', '#cc5925', '#11846e', '#be3e72']
const limit = (n) => Math.max(0, Math.min(1, n))
const curve = (v) => 1 - (1 - limit(v)) ** 3
const hue = (a) => a.color || palette[(a.index ?? 0) % palette.length]

export function SwarmMark({ size = 23 }) {
  return (
    <svg
      aria-hidden="true"
      width={size * 1.4}
      height={size}
      viewBox="0 0 36 25"
      fill="none"
      className="swarm-mark"
    >
      {[
        [1, 6, -7],
        [11, 1, 2],
        [23, 4, 13],
      ].map(([x, y, r], i) => (
        <path
          key={i}
          d={POINTER}
          fill={palette[i]}
          stroke="white"
          strokeWidth="1.5"
          strokeLinejoin="round"
          transform={'translate(' + x + ' ' + y + ') rotate(' + r + ') scale(.9)'}
        />
      ))}
    </svg>
  )
}

function resolve(agents, root, time) {
  const parent = root.parentElement
  const bounds = root.getBoundingClientRect()
  if (!parent || !bounds.width || !bounds.height) return []
  // The same function works inside the scaled camera used for product captures.
  const sx = root.clientWidth / bounds.width,
    sy = root.clientHeight / bounds.height
  const getPoint = ([t, selector, fx = 0.5, fy = 0.5]) => {
    const r = (selector ? parent.querySelector(selector) : root)?.getBoundingClientRect()
    if (!r || r.width <= 0 || r.height <= 0) return null
    return [
      t,
      (r.left - bounds.left + fx * r.width) * sx,
      (r.top - bounds.top + fy * r.height) * sy,
    ]
  }
  const active = []
  agents.forEach((a, index) => {
    if (time < a.start || time > a.end) return
    const track = a.track.map(getPoint).filter(Boolean)
    if (!track.length) return
    const i = a.index ?? index,
      bend = a.bend ?? (i % 2 ? -0.64 : 0.64)
    const p = position(track, time, bend)
    const age = time - a.start
    const click = a.clicks?.find((x) => time >= x && time < x + 0.48)
    const pulse = click == null ? 1 : (time - click) / 0.48
    const at = click != null ? position(track, click, bend) : p
    const origin = { x: track[0][1], y: track[0][2] }
    active.push({
      ...a,
      ...p,
      track,
      bend,
      age,
      index,
      origin,
      at,
      pulse,
      opacity: curve(age / 0.24) * limit((a.end - time) / 0.3),
    })
  })
  return active
}

function render(root, agents, time) {
  const list = resolve(agents, root, time)
  const small = root.clientWidth < 490
  const scale = small ? 0.51 : 0.58
  const labels = list.map((a) => ({
    x: a.x / scale,
    y: a.y / scale,
    left: a.left,
    width: (root.children[a.index]?.querySelector('span')?.offsetWidth || 75) / scale,
  }))
  const placement = declutter(labels, root.clientWidth / scale, root.clientHeight / scale)
  for (const el of root.children) el.style.visibility = 'hidden'
  list.forEach((a, i) => {
    const holder = root.children[a.index]
    if (!holder) return
    holder.style.visibility = 'visible'
    holder.style.opacity = a.opacity
    const [paths, pointer] = holder.children
    const [dash, tail, pulse] = paths.children
    dash.setAttribute('d', tether(a.origin, a))
    dash.style.opacity = 0.52 * (1 - limit(a.age / 1.35))
    const path = trail(a.track, time, a.bend)
    tail.setAttribute(
      'd',
      path.length
        ? 'M' + path[0].x1 + ' ' + path[0].y1 + path.map((p) => 'L' + p.x2 + ' ' + p.y2).join('')
        : '',
    )
    pulse.setAttribute('cx', a.at.x)
    pulse.setAttribute('cy', a.at.y)
    pulse.setAttribute('r', 5 + 24 * curve(a.pulse))
    pulse.style.opacity = limit(1 - a.pulse)
    pointer.style.transform = 'translate3d(' + a.x + 'px,' + a.y + 'px,0)'
    const [arrow, label] = pointer.children
    arrow.style.transform =
      'scale(' +
      (0.6 + 0.4 * curve(a.age / 0.27)) * (1 - 0.22 * Math.sin(Math.PI * limit(a.pulse * 2))) +
      ')'
    label.style.opacity = curve((a.age - 0.08) / 0.2)
    label.style.transform =
      'translate3d(' + placement[i].x * scale + 'px,' + placement[i].y * scale + 'px,0)'
  })
}

export function SwarmLayer({ time, agents }) {
  const node = useRef(null)
  const current = useRef()
  useLayoutEffect(() => {
    current.current = () => render(node.current, agents, time)
    current.current()
  })
  useLayoutEffect(() => {
    const observer = new ResizeObserver(() => current.current?.())
    observer.observe(node.current)
    return () => observer.disconnect()
  }, [])
  return (
    <div ref={node} className="swarm-layer" aria-hidden="true">
      {agents.map((a, i) => (
        <div
          className="swarm-pointer"
          key={i}
          style={{ '--pointer-ink': hue({ ...a, index: a.index ?? i }) }}
        >
          <svg className="swarm-trace" stroke="currentColor" fill="none">
            <path strokeWidth="1.5" strokeDasharray="1 5" strokeLinecap="round" />
            <path opacity=".27" strokeWidth="2" strokeLinecap="round" />
            <circle strokeWidth="1.6" fill="currentColor" fillOpacity=".1" />
          </svg>
          <div className="swarm-pointer-tip">
            <svg width="19" height="27" viewBox="0 0 14 20">
              <path
                d={POINTER}
                strokeWidth="1.6"
                fill="currentColor"
                stroke="white"
                strokeLinejoin="round"
              />
            </svg>
            <span>{a.label}</span>
          </div>
        </div>
      ))}
    </div>
  )
}
