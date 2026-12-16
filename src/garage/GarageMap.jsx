import React, { useEffect, useMemo, useState } from 'react'
import { IconPlayerSkipForward, IconRotateClockwise } from '@tabler/icons-react'
import RouteIllustration from './RouteIllustration.jsx'
import { chart, journey } from './routes.js'
import './map.css'

export { routeColor } from './routes.js'

function Playback({ route }) {
  const [playing, setPlaying] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [progress, setProgress] = useState(playing ? 0 : 1)
  useEffect(() => {
    if (!playing) return
    const duration = Math.min(14000, 1300 * route.legs.length)
    let start
    let frame
    function tick(now) {
      start ??= now
      const fraction = Math.min(1, (now - start) / duration)
      setProgress(fraction)
      if (fraction < 1) frame = requestAnimationFrame(tick)
      else setPlaying(false)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing, route.legs.length])
  const Icon = playing ? IconPlayerSkipForward : IconRotateClockwise
  return (
    <figure className="garage-map">
      <div className="garage-map-header">
        <h3>
          Richardson, TX <span>· {(route.meters / 1609.344).toFixed(1)} mi</span>
        </h3>
        <button
          type="button"
          className="text-action"
          onClick={() => {
            setProgress(playing ? 1 : 0)
            setPlaying(!playing)
          }}
        >
          <Icon size={17} stroke={1.8} aria-hidden="true" />
          {playing ? 'Show full route' : 'Replay route'}
        </button>
      </div>
      <RouteIllustration route={route} progress={progress} />
      <figcaption>
        U.S. Census Bureau · City of Richardson · OSRM ·{' '}
        <a rel="noreferrer" target="_blank" href={chart.credits.license}>
          © OpenStreetMap contributors
        </a>
        {' · '}
        <a rel="noreferrer" target="_blank" href={chart.credits.fix}>
          Fix the map
        </a>
      </figcaption>
    </figure>
  )
}

export default function GarageMap({ trips }) {
  const route = useMemo(() => journey(trips), [trips])
  if (!route) return <p className="footnote">No map for this stop combination.</p>
  return <Playback key={route.legs.map((edge) => edge.to).join('/')} route={route} />
}
