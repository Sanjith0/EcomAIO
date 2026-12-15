import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  IconArrowUpRight,
  IconBuildingStore,
  IconCheck,
  IconPlayerPlayFilled,
  IconShoppingBag,
} from '@tabler/icons-react'
import { money } from '../model.js'
import { story, clamp, out, ramp, fade, fly, introClick } from './story.js'
import { OwnerCursor } from './LiveSwarm.jsx'

// Optional assets are supplied separately at staging time, never by a remote
// font/image service or through a seller account.
export const branded = import.meta.env.VITE_STUDIO_EDITION === 'branded'
export const clipUrl = import.meta.env.VITE_STUDIO_CLIP
export const audioUrl = import.meta.env.VITE_STUDIO_AUDIO
const winner = story.winner

// Keep the two short local media assets seekable even when the static host
// doesn't implement HTTP byte ranges. Each file is fetched once per page.
const files = new Map()
export function prepareMedia(path, type) {
  if (!path || files.has(path)) return
  const item = {}
  item.ready = fetch(path)
    .then(async (response) => {
      if (!response.ok) throw new Error('Media not available')
      return URL.createObjectURL(new Blob([await response.arrayBuffer()], { type }))
    })
    .catch(() => path)
    .then((url) => (item.url = url))
  files.set(path, item)
}
export function useMediaFile(path, type) {
  const [url, setUrl] = useState(() => files.get(path)?.url)
  useEffect(() => {
    if (!path || url) return
    prepareMedia(path, type)
    let mounted = true
    files.get(path).ready.then((value) => {
      if (mounted) setUrl(value)
    })
    return () => {
      mounted = false
    }
  }, [path, type, url])
  return url
}

export function Logo({ dark = true, closing = false }) {
  if (!branded)
    return (
      <span className="cm-word">
        <IconBuildingStore stroke={1.8} /> EcomAIO
      </span>
    )
  const mark = closing ? 'lockup' : 'wordmark'
  return (
    <img
      className="cm-logo"
      src={'./edition/perplexity-' + mark + (dark ? '-offwhite.svg' : '-offblack.svg')}
      alt="Perplexity"
    />
  )
}

export function Signature() {
  return (
    <div className="cm-signature">
      <Logo />
      <span>Commerce Manager</span>
    </div>
  )
}
export function Sample() {
  return <span className="cm-sample">Sample data</span>
}
export function FilmMast({ t }) {
  return (
    <div className="cm-film-mast">
      <div style={{ opacity: 1 - ramp(t, 48.83, 49.42) }}>
        <Signature />
      </div>
      <div className="cm-mast-right">
        <span>{story.store}</span>
        <Sample />
      </div>
    </div>
  )
}
export function CreatorClip({ t, still, playing, loop }) {
  const ref = useRef(null)
  const local = useMediaFile(still ? null : clipUrl, 'video/mp4')
  const [unavailable, setUnavailable] = useState(false)
  useLayoutEffect(() => {
    const video = ref.current
    if (!video) return
    if (!loop && Math.abs((video.currentTime || 0) - t) > (playing ? 0.22 : 0.047)) {
      video.currentTime = Math.min(7.94, t)
    }
    if (playing && video.paused) video.play()?.catch(() => {})
    if (!playing && !video.paused) video.pause()
  }, [t, playing, loop, local])
  if (still) return <img className="cm-clip" src={still} alt="" data-frame="true" />
  if (!local || unavailable)
    return (
      <img
        className="cm-clip"
        src="./studio/maya.webp"
        alt=""
        style={{ transform: 'scale(' + (1.025 + 0.025 * Math.sin(t * 0.7)) + ')' }}
      />
    )
  return (
    <video
      className="cm-clip"
      muted
      playsInline
      loop={loop}
      preload="auto"
      disablePictureInPicture
      ref={ref}
      src={local}
      onError={() => setUnavailable(true)}
      poster="./studio/maya.webp"
      aria-label="Maya opens a cooler on a camping trip"
    />
  )
}

export function ShopLabel() {
  return (
    <div className="cm-shop-label">
      <img src="./images/tiktok.com.png" alt="" />
      TikTok Shop
      <span />
      Last 7 days
    </div>
  )
}

export function PortraitDeck({ t, playing, still, loop = false }) {
  const angle = loop ? 0 : 1 - ramp(t, 0, 4.4)
  const spread = loop ? 1 : 0.4 + 0.6 * out(t, -0.25, 1.6)
  const phase = 0.48 * Math.sin(t * 0.72)
  const receipts = [winner.receipts[4], winner.receipts[2], winner.receipts[0]]
  return (
    <div className="cm-reels">
      {['camp2', 'camp3'].map((file, i) => {
        const dir = i ? 1 : -1
        const shift = dir * (182 * spread + 28)
        return (
          <div
            key={file}
            className="cm-reel cm-reel-side"
            style={{
              transform:
                'translateX(' +
                shift +
                'px) translateY(' +
                (6 * phase * dir + 30) +
                'px) rotate(' +
                dir * (10 * spread + 1) +
                'deg) scale(.826)',
              opacity: 0.83 * spread,
            }}
          >
            <img src={'./images/' + file + '.webp'} alt="" />
          </div>
        )
      })}
      <div
        className="cm-reel cm-reel-main"
        style={{ transform: 'rotate(' + (2.6 * angle + phase - 1.8) + 'deg)' }}
      >
        <CreatorClip t={t} still={still} playing={playing} loop={loop} />
        <div className="cm-reel-foot">
          <div>
            <IconPlayerPlayFilled size={24} />
            {(winner.views / 1000).toFixed(1)}K views
          </div>
          <b>{winner.handle}</b>
          <span>{winner.title}</span>
          <div className="cm-clip-track">
            <span style={{ transform: 'scaleX(' + clamp(t / 8) + ')' }} />
          </div>
        </div>
      </div>
      <div className="cm-sale-stack">
        {receipts.map((o, i) => {
          const start = [0.22, 1.93, 3.94][i]
          const time = loop ? (t + 0.88) % 8 : t
          const r = time - start
          const a = fade(r, 0, 0.35, 2.5, 2.93)
          if (!a) return null
          const up = i < 2 ? ramp(time, [1.93, 3.94][i], [2.27, 4.28][i]) : 0
          return (
            <div
              className="cm-sale"
              key={i}
              style={{
                opacity: a * (1 - up * 0.3),
                transform:
                  'translate(' +
                  ((1 - out(r, 0, 0.56)) * 65 + up * 12) +
                  'px,' +
                  ((1 - out(r, 0, 0.62)) * 43 - up * 100 - r * 2) +
                  'px) scale(' +
                  (0.87 + 0.13 * out(r, 0, 0.38) - up * 0.06) +
                  ')',
              }}
            >
              <span className="cm-order-icon">
                <IconShoppingBag size={31} stroke={1.7} />
              </span>
              <span>
                <b>Order #{o.id}</b>
                <small>Trail Cooler</small>
              </span>
              <strong>+{money(o.sales, 0)}</strong>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function MiniTrace({ t }) {
  // Seven actual daily affiliate totals, accumulated from the example ledger.
  const counts = Array.from(
    { length: 7 },
    (_, i) => winner.receipts.filter((o) => o.day >= 6 - i).length,
  )
  const nums = [0, ...counts]
  const x = (i) => i * 78 + 8,
    y = (n) => 100 - (88 * n) / winner.orders
  const path = nums
    .map((n, i) =>
      i === 0
        ? 'M8 100'
        : 'C' +
          (x(i - 1) + 39) +
          ' ' +
          y(nums[i - 1]) +
          ' ' +
          (x(i) - 39) +
          ' ' +
          y(n) +
          ' ' +
          x(i) +
          ' ' +
          y(n),
    )
    .join(' ')
  const k = out(t, 0.35, 4.66)
  return (
    <svg width="576" height="122" viewBox="0 0 576 122" aria-hidden="true">
      <defs>
        <linearGradient id="traceInk" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop stopColor="#bff49e" stopOpacity=".2" />
          <stop offset="1" stopColor="#a7dc85" stopOpacity="0" />
        </linearGradient>
        <clipPath id="cm-trace-clip">
          <rect x="0" y="0" width={576 * k} height="122" />
        </clipPath>
      </defs>
      <g clipPath="url(#cm-trace-clip)">
        {nums.map((n, i) => (
          <line
            key={i}
            x1={x(i)}
            x2={x(i)}
            y1={y(n)}
            y2="114"
            stroke="white"
            strokeOpacity=".25"
            strokeDasharray="1 5"
          />
        ))}
        <path d={path + 'L554 120 L8 120Z'} fill="url(#traceInk)" />
        <path d={path} stroke="#c5fc88" strokeWidth="3.3" fill="none" />
        {nums.map((n, i) => (
          <circle key={i} cx={x(i)} cy={y(n)} r={i === 7 ? 6.1 : 3.8} fill="#c5fc88" />
        ))}
      </g>
    </svg>
  )
}

export function Opener({ t, playing, still }) {
  const shift = ramp(t, 4.38, 5.16)
  const cut = ramp(t, 7.17, 7.72)
  const zoom = 1 + 0.13 * (1 - out(t, 0, 2.6)) + 0.035 * ramp(t, 1.6, 7.3)
  return (
    <div className="cm-scene cm-open" style={{ opacity: 1 - cut }}>
      <div className="cm-background" style={{ transform: 'scale(' + (zoom + 0.05) + ')' }} />
      <div
        className="cm-deck-anchor"
        style={{
          transform: 'translate3d(' + -50 * cut + 'px,0,0) scale(' + (zoom - 0.23 * cut) + ')',
          transformOrigin: '52% 45%',
        }}
      >
        <PortraitDeck t={t} still={still} playing={playing} />
      </div>
      <div className="cm-intro-copy" style={{ transform: 'translateX(' + -110 * cut + 'px)' }}>
        <div style={fly(t, -0.24, 0.78, 18)}>
          <ShopLabel />
        </div>
        <div className="cm-big" style={fly(t, -0.36, 0.96, 55)}>
          One video.
        </div>
        <div className="cm-big cm-lime" style={fly(t, 0.13, 0.69, 47)}>
          {winner.orders} orders.
        </div>
        <div className="cm-opener-facts" style={fly(t, 0.82, 0.72)}>
          <span>{money(winner.gmv, 0)} in sales</span>
          <i />
          {winner.clicks} clicks
        </div>
        <div style={{ position: 'relative', height: 130, marginTop: 36 }}>
          <div style={{ opacity: 1 - shift, transform: 'translateY(' + -30 * shift + 'px)' }}>
            <MiniTrace t={t} />
          </div>
          <div
            className="cm-cta-look"
            style={{
              opacity: shift,
              transform:
                'translateY(' +
                22 * (1 - shift) +
                'px) scale(' +
                (1 - 0.03 * Math.sin(Math.PI * ramp(t, 7, 7.22))) +
                ')',
            }}
          >
            {t < introClick ? (
              <>
                <span>Find more creators</span>
                <IconArrowUpRight size={31} stroke={2} />
              </>
            ) : (
              <>
                <IconCheck size={29} />
                Searching
              </>
            )}
          </div>
        </div>
      </div>
      <OwnerCursor
        t={t}
        start={5.22}
        end={7.56}
        clicks={[introClick]}
        track={[
          [5.22, 844, 907],
          [5.38, 844, 907],
          [6.29, 352, 785],
          [6.53, 352, 785],
          [6.97, 420, 786],
          [7.4, 420, 786],
        ]}
      />
    </div>
  )
}
