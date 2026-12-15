import React from 'react'
import { FilmMast, Opener } from './Media.jsx'
import { Outreach } from './Outreach.jsx'
import { Finish, RouteScene, ShippingScene } from './Fulfillment.jsx'
import { BoxScenes } from './BoxScenes.jsx'
import './cinema.css'
import './scout-shots.css'
import './shipping-shots.css'

// One logical stage for the interactive player and the 60 fps export. No
// timers or persistent state in the shots, including the two load diagrams.
export function Stage({ time: t, playing = false, still, film = false, shipping = true }) {
  return (
    <div className="cm-stage" aria-hidden="true">
      {shipping && t < 29.32 && <BoxScenes t={t} />}
      {!shipping && t < 7.75 && <Opener t={t} playing={playing} still={still} />}
      {!shipping && t > 7.18 && t < 29.33 && <Outreach t={t} />}
      {t > 28.57 && t < 42.22 && <ShippingScene t={t} />}
      {t > 41.68 && t < 49.68 && <RouteScene t={t} />}
      {t > 48.8 && <Finish t={t} />}
      {film && <FilmMast t={t} />}
    </div>
  )
}
