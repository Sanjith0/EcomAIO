import React from 'react'
import { colors, POINTER, declutter, position, tether, trail } from './liveswarm.js'
import { clamp, out, ramp } from './story.js'

export function LiveSwarm({ agents, t, width = 1920, height = 1080 }) {
  const current = agents
    .filter((a) => t >= a.start && t <= a.end)
    .map((a, i) => {
      const index = a.index ?? i
      const bend = index % 2 ? -1 : 1
      const col = a.you ? { base: '#faf8f5', deep: '#192424', soft: '#faf8f5' } : colors[index]
      const p = position(a.track, t, bend)
      const age = t - a.start
      const opacity = out(age, 0, 0.29) * (1 - ramp(t, a.end - 0.37, a.end))
      return { ...a, ...p, age, index, col, bend, opacity, width: a.you ? 91 : 164 }
    })
  const offsets = declutter(current, width, height)
  return (
    <div
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 30 }}
    >
      <svg
        width={width}
        height={height}
        viewBox={'0 0 ' + width + ' ' + height}
        style={{ position: 'absolute' }}
      >
        {current.map((a) => (
          <g key={a.label} stroke={a.col.base} opacity={a.opacity} fill="none">
            {a.origin && a.age < 1.55 && (
              <path
                d={tether(a.origin, a)}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeDasharray="1 7"
                opacity={0.83 * (1 - a.age / 1.55) * clamp(a.age * 7)}
              />
            )}
            {!a.you &&
              trail(a.track, t, a.bend).map((s, i) => (
                <line key={i} {...s} strokeLinecap="round" />
              ))}
            {a.clicks?.map((click) => {
              const k = (t - click) / 0.59
              if (k < 0 || k > 1) return null
              const pt = position(a.track, click, a.bend)
              return (
                <circle
                  key={click}
                  cx={pt.x}
                  cy={pt.y}
                  r={9 + 46 * out(k, 0, 1)}
                  strokeWidth={3}
                  stroke={a.you ? '#c5fc88' : a.col.soft}
                  fill={a.col.base}
                  fillOpacity="0.09"
                  opacity={0.92 * (1 - k)}
                />
              )
            })}
          </g>
        ))}
      </svg>
      {current.map((a, i) => {
        const click = a.clicks?.find((c) => t >= c && t < c + 0.3)
        const press = click == null ? 1 : 1 - 0.18 * Math.sin((Math.PI * (t - click)) / 0.3)
        const k = 0.67 + out(a.age, 0, 0.3) * 0.33
        const drift = Math.sin((t + a.index) * 2.28)
        return (
          <div
            key={a.label}
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              opacity: a.opacity,
              transformOrigin: '0 0',
              transform: 'translate3d(' + a.x + 'px,' + a.y + 'px,0) scale(' + k + ')',
            }}
          >
            <svg
              viewBox="0 0 14 20"
              width="30"
              height="43"
              style={{
                position: 'absolute',
                overflow: 'visible',
                transform: 'scale(' + press + ')',
                transformOrigin: '0 0',
                filter: 'drop-shadow(0 3px 6px rgba(0,0,0,.42))',
              }}
            >
              <path
                d={POINTER}
                fill={a.col.base}
                stroke={a.you ? '#182320' : 'white'}
                strokeWidth="1.35"
                strokeLinejoin="round"
              />
            </svg>
            <div
              style={{
                position: 'absolute',
                left: offsets[i].x,
                top: offsets[i].y + drift * 1.6,
                height: 44,
                width: a.width,
                whiteSpace: 'nowrap',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 9,
                background: a.col.deep,
                color: '#fff',
                fontWeight: 605,
                fontSize: 22,
                letterSpacing: '-0.012em',
                borderRadius: 28,
                boxShadow: '0 0 0 1.5px rgba(255,255,255,.65), 0 8px 30px rgba(0,0,0,.27)',
                opacity: a.origin ? ramp(a.age, 0.48, 0.79) : 1,
              }}
            >
              {!a.you && (
                <span
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 10,
                    background: 'white',
                    opacity: 0.78 + 0.22 * drift,
                  }}
                />
              )}
              {a.label}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function OwnerCursor({ t, track, clicks, start, end, left }) {
  return <LiveSwarm t={t} agents={[{ label: 'You', you: true, left, track, clicks, start, end }]} />
}
