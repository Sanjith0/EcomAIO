import React from 'react'
import { IconArrowRight, IconCheck, IconMinus, IconPlus } from '@tabler/icons-react'
import { destinations, dimsText, item, money, num, products, round } from '../model.js'
import { shapeText } from '../packing/present.js'
import { LiveSwarm, OwnerCursor } from './LiveSwarm.jsx'
import { PackModel } from './PackModel.jsx'
import { compareAt, fitAt, fitStory, quantityAt } from './boxStory.js'
import { fly, mix, out, progress, ramp, transition } from './story.js'
import './box-scenes.css'

const { single, pair, apart, examples, rateCount, saving } = fitStory
const lane = destinations[0]
const center = (i) => 303 + i * 438
const rowY = (i) => 400 + i * 152
const shift = (x, y, scale = 1) => 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ')'
const lerpPose = (a, b, k) => a.map((v, i) => mix(v, b[i], k))
const area = (plan) => plan.cartons.reduce((n, b) => n + b.area, 0)
const maxArea = Math.max(...examples.map(area))
const sumOfRates = examples.map((plan) => plan.rates.length)
const checks = examples.map((_, i) => {
  const time = fitAt[i],
    x = center(i),
    start = 7.41 + i * 0.205
  return {
    label: 'Packer ' + (i + 1),
    index: i,
    origin: { x: 960, y: 314 },
    clicks: [time],
    start,
    end: time + 0.92,
    left: i === 3,
    track: [
      [start, 960 + (i - 1.5) * 14, 314],
      [start + 0.75, x - 75, 425 + (i % 2) * 37],
      [time - 0.89, x + 49, 564],
      [time - 0.23, x - 20, 842],
      [time + 0.19, x - 20, 842],
      [time + 0.92, x + 61, 922],
    ],
  }
})

// Keep the cartons as persistent objects: one product becomes two parcels,
// all four layouts rotate into a ledger, and the winning stack lifts out.
// Poses, camera and transaction marks all use the same seekable clock.
function Cartons({ t }) {
  const split = ramp(t, quantityAt, 5.5)
  const fan = ramp(t, 5.66, 6.61)
  const sort = transition(t, 14.35, 15.56)
  const reveal = transition(t, compareAt + 0.06, 22.51)
  return examples.flatMap((plan, i) =>
    plan.cartons.map((carton, j) => {
      const singles = plan === apart,
        best = plan === pair
      if ((!singles && t < 5.7) || (singles && j && t < quantityAt) || (!best && t >= 22.48))
        return null
      let pos,
        opacity = 1,
        packing = 1,
        angle = 0,
        lift = 0
      if (singles) {
        const opening = j ? [2050, 562, 503] : [1366, 556, 1064]
        const duo = [1118 + j * 499, 550 + (j - 0.5) * 99, 544]
        const column = [center(i) + (j - 0.5) * 167, 501 + (j - 0.5) * 108, 278]
        pos = lerpPose(lerpPose(opening, duo, split), column, fan)
        opacity = j ? split : 1
        angle = (j ? 14 : -16 + 29 * ramp(t, -0.3, 4.62)) * (1 - split) + (j ? -7 : 9) * split
        lift = j ? 0 : 0.6 * (1 - ramp(t, 0.11, 1.96))
        packing = j ? progress(t, 4.91, 5.78) : 1
      } else {
        const enter = out(t, 5.78 + (2 - i) * 0.14, 7.09 + (2 - i) * 0.14)
        opacity = enter
        pos = lerpPose([center(i) - 39, 537 + 56 * (2 - i), 208], [center(i), 501, 464], enter)
        const fall = progress(t, 6.11 + (2 - i) * 0.14, 7.69 + (2 - i) * 0.14)
        packing = fall
        angle = mix(-18 + i * 4, [10, -1, 10][i], ramp(t, 6.01, 13.97))
        lift = 0.28 * Math.sin(Math.PI * ramp(t, fitAt[i] - 1.26, fitAt[i] + 0.32))
      }
      const thumb = singles ? [154 + j * 72, rowY(i) - 16 + j * 29, 126] : [191, rowY(i), 178]
      pos = lerpPose(pos, thumb, sort)
      angle *= 1 - sort
      if (best) {
        pos = lerpPose(pos, [474, 507, 900], reveal)
        angle += (-14 + 31 * ramp(t, 21.71, 29.02)) * reveal
        lift += ramp(t, 21.58, 22.92) * (1 - ramp(t, 23.29, 25.18))
      } else {
        opacity *= 1 - ramp(t, 21.24, 21.97)
        pos[0] -= reveal * 245
      }
      const [x, y, width] = pos
      return (
        <div
          key={i + '-' + j}
          className="cf-object"
          style={{
            zIndex: best ? 5 : 3,
            opacity,
            transform: shift(x - width / 2, y - width * 0.375, width / 1000),
          }}
        >
          <PackModel carton={carton} progress={packing} angle={angle} explode={lift} />
        </div>
      )
    }),
  )
}

function AddItem({ t }) {
  const cut = ramp(t, 5.61, 6.34),
    q = ramp(t, quantityAt, 5.16)
  const press = Math.sin(Math.PI * progress(t, quantityAt - 0.11, quantityAt + 0.17))
  return (
    <div className="cm-scene" style={{ opacity: 1 - cut, transform: shift(-188 * cut, 0) }}>
      <div className="cf-welcome">
        <div className="cf-lane" style={fly(t, -0.42, 0.77)}>
          Richardson, TX <IconArrowRight size={30} stroke={1.5} /> {lane.name}
        </div>
        <div className="cf-prompt" style={fly(t, -0.65, 0.85, 30)}>
          One order.
        </div>
        <div className="cf-prompt cm-lime" style={fly(t, -0.33, 0.83, 50)}>
          Which box?
        </div>
      </div>
      <div className="cf-input" style={fly(t, 0.39, 0.85, 38)}>
        <img src="./images/gear0.webp" alt="" />
        <div>
          {products[0].name}
          <small>{dimsText(item)} each</small>
        </div>
        <div className="cf-count">
          <IconMinus size={31} stroke={1.6} style={{ opacity: 0.33 + 0.67 * q }} />
          <div>
            <div style={{ transform: shift(0, -70 * q) }}>1</div>
            <div style={{ transform: shift(0, -70 * q) }}>2</div>
          </div>
          <span style={{ transform: 'scale(' + (1 - 0.115 * press) + ')' }}>
            <IconPlus size={33} stroke={2} />
          </span>
        </div>
      </div>
      {[single, apart].map((p, i) => {
        const k = i ? out(t, 4.97, 5.37) : out(t, 1.08, 1.75) * (1 - ramp(t, 4.81, 4.99))
        return (
          <div
            className="cf-single-price"
            key={i}
            style={{ opacity: k, transform: shift(0, (1 - k) * 21) }}
          >
            {i ? 'Two boxes, shipped separately' : 'One box + postage'}
            <b>{money(p.total)}</b>
          </div>
        )
      })}
      <OwnerCursor
        t={t}
        start={2.84}
        end={5.54}
        clicks={[quantityAt]}
        track={[
          [2.84, 1102, 971],
          [3.06, 1102, 971],
          [3.91, 619, 749],
          [4.16, 619, 749],
          [4.69, 750, 693],
          [5.08, 750, 693],
          [5.54, 837, 752],
        ]}
      />
    </div>
  )
}

function Layouts({ t }) {
  const exit = ramp(t, 14.3, 14.95)
  const checked = fitAt.reduce((count, at, i) => count + (t >= at ? sumOfRates[i] : 0), 0)
  return (
    <div className="cm-scene" style={{ opacity: 1 - exit }}>
      <div className="cf-arrivals" style={fly(t, 6.0, 0.78, 37)}>
        <div>
          Two items. <span className="cm-lime">Four ways to ship.</span>
        </div>
        <div className="cf-tally">
          {checked ? (
            <>
              <span>{checked}</span> of {rateCount} rates checked
            </>
          ) : (
            dimsText(item) + ' each'
          )}
        </div>
      </div>
      {examples.map((p, i) => {
        const at = fitAt[i],
          done = out(t, at, at + 0.34)
        const press = Math.sin(Math.PI * progress(t, at - 0.06, at + 0.2))
        const separate = p === apart
        const sides = p.cartons[0].inside
        return (
          <div
            className="cf-arrival"
            key={i}
            style={{ left: center(i) - 219, ...fly(t, 6.48 + i * 0.1, 0.66, 40) }}
          >
            <div className="cf-arrival-text">
              <div>{shapeText(p)}</div>
              <div>
                {separate && <span>2 × (</span>}
                {sides.map((v, j) => (
                  <React.Fragment key={j}>
                    {j > 0 ? ' × ' : ''}
                    <b className={i === j ? 'cm-lime' : ''}>{v}</b>
                  </React.Fragment>
                ))}
                {separate && <span>)</span>} in
              </div>
              <div
                className={'cf-fit-check' + (done ? ' is-ok' : '')}
                style={{ transform: shift(0, 0, 1 - 0.068 * press) }}
              >
                {done ? (
                  <>
                    <IconCheck size={28} stroke={1.94} />
                    {separate ? '1 per box' : 'Fits both'}
                  </>
                ) : (
                  'Check fit'
                )}
              </div>
            </div>
          </div>
        )
      })}
      <LiveSwarm t={t} agents={checks} />
    </div>
  )
}

function Ledger({ t }) {
  const reveal = out(t, 16.9, 17.64),
    win = ramp(t, 18.72, 19.4)
  const headline = ramp(t, 17.03, 17.65)
  const exit = ramp(t, 21.28, 21.99)
  const press = Math.sin(Math.PI * progress(t, compareAt - 0.08, compareAt + 0.21))
  return (
    <div
      className="cm-scene cf-ledger"
      style={{ opacity: 1 - exit, transform: shift(0, -55 * exit) }}
    >
      <div className="cf-arrivals" style={fly(t, 14.89, 0.79, 42)}>
        <div className="cf-roll">
          <div style={{ opacity: 1 - headline, transform: shift(0, -94 * headline) }}>
            Three shapes. <span className="cm-lime">Same postage.</span>
          </div>
          <div style={{ opacity: headline, transform: shift(0, 94 * (1 - headline)) }}>
            Less cardboard. <span className="cm-lime">Lower total.</span>
          </div>
        </div>
        <div
          className="cf-view-rates"
          style={{ opacity: out(t, 19, 19.47), transform: shift(0, 0, 1 - 0.06 * press) }}
        >
          Compare rates <IconArrowRight size={30} stroke={1.7} />
        </div>
      </div>
      <div className="cf-grid cf-keys" style={fly(t, 15.07, 0.62)}>
        <div>Inside size</div>
        <div style={{ opacity: reveal }}>Box surface</div>
        <div>Postage</div>
        <div style={{ opacity: reveal }}>Box cost</div>
        <div style={{ opacity: reveal }}>Total</div>
      </div>
      {examples.map((p, i) => {
        const best = p === pair
        const enter = out(t, 15.11 + i * 0.12, 15.85 + i * 0.12)
        const sum = out(t, 17.96 + 0.12 * i, 18.53 + 0.12 * i)
        const areaAt = out(t, 16.77 + 0.09 * i, 17.73 + 0.09 * i)
        const dim = dimsText(p.cartons[0].inside)
        return (
          <div
            key={i}
            className={'cf-grid cf-plan' + (best ? ' cf-winner' : '')}
            style={{
              top: rowY(i) - 71,
              opacity: enter,
              '--won': win,
            }}
          >
            <div>
              <div className="cf-numeral">{p === apart ? '2 × (' + dim + ')' : dim}</div>
              <span>{shapeText(p)}</span>
            </div>
            <div className="cf-material" style={{ opacity: areaAt }}>
              {num(area(p))} in²
              <div>
                <span style={{ transform: 'scaleX(' + (areaAt * area(p)) / maxArea + ')' }} />
              </div>
            </div>
            <div className="cf-digit">
              <div className="cf-numeral" style={fly(t, 15.45 + i * 0.09, 0.51, 22)}>
                {money(p.postage)}
              </div>
              <span>
                {p === apart ? '2 × ' + p.rate.carrier : p.rate.carrier + ' ' + p.rate.service}
              </span>
            </div>
            <div className="cf-digit cf-numeral" style={fly(t, 17.27 + 0.12 * i, 0.59, 26)}>
              <i>+</i>
              {money(p.materials)}
            </div>
            <div
              className="cf-digit cf-numeral cf-strong"
              style={{ opacity: sum, transform: shift(0, 22 * (1 - sum)) }}
            >
              <i>=</i>
              {money(p.total)}
            </div>
            {best && (
              <>
                <svg className="cf-trace" viewBox="0 0 1752 142">
                  <rect
                    x="2"
                    y="2"
                    width="1748"
                    height="138"
                    rx="22"
                    pathLength={1}
                    strokeDasharray={1}
                    strokeDashoffset={1 - win}
                  />
                </svg>
                <span className="cf-low" style={{ opacity: win }}>
                  Lowest total
                </span>
              </>
            )}
          </div>
        )
      })}
      <OwnerCursor
        t={t}
        start={19.4}
        end={21.71}
        clicks={[compareAt]}
        left
        track={[
          [19.4, 1350, rowY(2) + 21],
          [19.96, 1649, rowY(2) + 27],
          [20.19, 1649, rowY(2) + 27],
          [20.95, 1724, 212],
          [21.28, 1724, 212],
          [21.71, 1810, 194],
        ]}
      />
    </div>
  )
}

function Winner({ t }) {
  const highlight = ramp(t, 24.13, 24.83)
  const lift = out(t, 22.06, 22.84)
  const delta = out(t, 25.71, 26.37)
  return (
    <div className="cm-scene cf-outcome">
      <div className="cf-stack-caption" style={fly(t, 22.31, 0.69, 44)}>
        <div>{dimsText(pair.cartons[0].inside)}</div>
        <span>
          Stacked <span>·</span> One box <span>·</span> {pair.fill}% filled
        </span>
      </div>
      <div
        className="cf-result-copy"
        style={{ opacity: lift, transform: shift(112 * (1 - lift), 0) }}
      >
        <div className="cf-result-head">
          Save <span className="cm-lime">{money(saving)}</span>
        </div>
        <div className="cf-versus">One box to {lane.name} instead of two.</div>
        <div className="cf-grid-rate cf-rate-key" style={fly(t, 22.32, 0.6)}>
          <span>Carrier &amp; service</span>
          <span>Transit</span>
          <span>Postage</span>
          <span>Total</span>
        </div>
        {pair.rates.map((rate, i) => (
          <div
            key={rate.index}
            className={'cf-grid-rate cf-service' + (i === 0 ? ' cf-result-win' : '')}
            style={{ ...fly(t, 22.48 + i * 0.14, 0.69), '--won': highlight }}
          >
            <div>
              <span className="cm-service">
                <img src={'./images/' + rate.carrier.toLowerCase() + '.com.png'} alt="" />
              </span>
              {rate.carrier} {rate.service}
            </div>
            <div>{rate.days} days</div>
            <div>{money(rate.quote)}</div>
            <b>{money(round(rate.quote + pair.materials))}</b>
            {i === 0 && (
              <span className="cf-low" style={{ opacity: highlight }}>
                Cheapest
              </span>
            )}
          </div>
        ))}
        <div
          className="cf-won-note"
          style={{ opacity: delta, transform: shift(0, 29 * (1 - delta)) }}
        >
          <span>
            Two boxes <b>{money(apart.total)}</b>
          </span>
          <IconArrowRight size={33} stroke={1.6} />
          <span>
            One box <b className="cm-lime">{money(pair.total)}</b>
          </span>
        </div>
      </div>
    </div>
  )
}

export function BoxScenes({ t }) {
  const cut = ramp(t, 28.56, 29.23)
  const spot = mix(72, 50, ramp(t, 5.51, 7.21)) - 26 * ramp(t, 21.6, 22.74)
  return (
    <div
      className="cm-scene cf-demo"
      style={{
        opacity: 1 - cut,
        transform: shift(-65 * cut, 0, 1 - 0.05 * cut),
        '--spot': spot + '%',
      }}
    >
      {t < 6.35 && <AddItem t={t} />}
      {t > 5.96 && t < 15 && <Layouts t={t} />}
      {t > 14.72 && t < 22.2 && <Ledger t={t} />}
      {t > 21.9 && <Winner t={t} />}
      <Cartons t={t} />
    </div>
  )
}
