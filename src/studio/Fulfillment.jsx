import React from 'react'
import {
  IconAlertTriangle,
  IconCheck,
  IconDeviceMobile,
  IconClock,
  IconArrowRight,
  IconWifi,
  IconAntennaBars5,
  IconBattery3,
} from '@tabler/icons-react'
import { money, clock, names } from '../model.js'
import { story, out, fly, transition, ramp, rateAt } from './story.js'
import { CartonView } from './CartonView.jsx'
import { CargoView } from './CargoView.jsx'
import { OwnerCursor } from './LiveSwarm.jsx'
import { Logo } from './Media.jsx'

function LogoTile({ name }) {
  return (
    <span className="cm-service">
      <img src={'./images/' + name.toLowerCase() + '.com.png'} alt="" />
    </span>
  )
}

function Exception({ t }) {
  const choose = ramp(t, 29.26, 29.95)
  const cut = ramp(t, 31.32, 31.82)
  return (
    <div className="cm-scene cm-exception" style={{ opacity: 1 - cut }}>
      <div className="cm-exception-copy" style={{ transform: 'translateY(' + -90 * cut + 'px)' }}>
        <div className="cm-small-title" style={fly(t, 28.69, 0.7)}>
          Today’s shipping <span> / </span> {money(story.start.spend)}
        </div>
        <div className="cm-exception-title" style={fly(t, 28.78, 0.93, 38)}>
          One label
          <br />
          looks off.
        </div>
        <div className="cm-exception-quote" style={fly(t, 29.26, 0.62, 42)}>
          {money(story.original.quote)}
        </div>
        <div className="cm-exception-usual" style={fly(t, 29.66, 0.56, 18)}>
          Usually {money(story.typical)} for this shipment
        </div>
      </div>
      <div
        className="cm-receipts"
        style={{
          transform:
            'perspective(2600px) rotateY(' +
            (-18 + choose * 12) +
            'deg) rotateZ(' +
            (3 - 3 * choose) +
            'deg) translateY(' +
            ((1 - choose) * 260 + 110 * cut) +
            'px) scale(' +
            (0.89 + choose * 0.11 + cut * 0.085) +
            ')',
        }}
      >
        {story.rows.map((o, i) => {
          const held = o.id === story.order.id
          return (
            <div
              key={o.id}
              className={'cm-order-line' + (held ? ' cm-flagged' : '')}
              style={{
                opacity: held ? 1 : 1 - choose * (0.24 + 0.206 * Math.abs(i - 3)),
                transform: held ? 'scale(' + (1 + 0.11 * choose) + ')' : undefined,
              }}
            >
              <LogoTile name={o.channel} />
              <div>
                <strong>{names[o.channel]}</strong>
                <small>
                  #{o.id}
                  {held ? ' · ' + o.qty + ' items' : ''}
                </small>
              </div>
              <div>
                {held ? 'FedEx 2Day' : o.carrier}
                <small>{o.city}</small>
              </div>
              <div className="cm-tagged-price">
                {o.fba ? '—' : money(o.cost)}
                {held && <small>On hold</small>}
              </div>
              {held && <IconAlertTriangle stroke={1.7} size={40} />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function PhoneApproval({ t, enter }) {
  const approved = t >= rateAt
  const click = out(t, rateAt, rateAt + 0.42)
  const trip = story.plan.trips[1]
  return (
    <>
      <div
        className="cm-device"
        style={{
          opacity: enter,
          transform:
            'perspective(2400px) translateY(' +
            (1 - enter) * 580 +
            'px) rotateX(' +
            -18 * (1 - enter) +
            'deg) rotateY(' +
            10 * (1 - enter) +
            'deg) scale(' +
            (0.91 + 0.09 * enter) +
            ')',
        }}
      >
        <div className="cm-screen-inset">
          <div className="cm-phone-time">
            10:30
            <span />
            <div>
              <IconAntennaBars5 size={24} />
              <IconWifi size={23} />
              <IconBattery3 size={25} />
            </div>
          </div>
          <div className="cm-phone-app">
            <Logo dark={false} />
            <span>Approvals</span>
          </div>
          <div className="cm-phone-title">{approved ? 'UPS approved.' : 'Switch to UPS?'}</div>
          <div className="cm-phone-sub">
            Amazon · #{story.order.id} · {story.order.city}
          </div>
          <div className="cm-phone-offer">
            {[story.original, story.best].map((item, i) => (
              <div key={i} className={'cm-phone-row' + (i ? ' best' : '')}>
                <LogoTile name={item.carrier} />
                <span>
                  {item.carrier} {item.service}
                </span>
                <strong>{money(item.quote)}</strong>
              </div>
            ))}
          </div>
          <div className="cm-phone-note">
            {approved
              ? 'Added to the ' + clock(trip.depart) + ' UPS trip.'
              : 'Arrives Friday instead of Thursday.'}
          </div>
          <div
            className="cm-phone-action"
            style={{
              transform: 'scale(' + (1 - 0.037 * Math.sin(Math.PI * click)) + ')',
              background: approved ? '#dbeed4' : '#09302d',
              color: approved ? '#17512e' : 'white',
            }}
          >
            {approved ? (
              <>
                <IconCheck size={30} stroke={2.1} />
                Saved {story.saving}
              </>
            ) : (
              'Use UPS · ' + money(story.best.quote)
            )}
          </div>
          <span className="cm-phone-hold">{approved ? 'View load plan' : 'Keep on hold'}</span>
          <i className="cm-grip" />
        </div>
      </div>
      <OwnerCursor
        t={t}
        start={37.69}
        end={41.4}
        clicks={[rateAt]}
        track={[
          [37.68, 1702, 550],
          [37.83, 1702, 550],
          [38.49, 1575, 682],
          [38.77, 1575, 682],
          [39.36, 1499, 850],
          [39.87, 1499, 850],
          [40.79, 1612, 902],
          [41.59, 1612, 902],
        ]}
      />
    </>
  )
}

function Comparison({ t }) {
  const sel = out(t, 33.69, 34.37)
  const phone = transition(t, 36.28, 37.31)
  const move = out(t, 31.64, 32.48)
  const delta = story.best.days - story.original.days
  // Extend the cutaway hold until the mobile decision; resume on approval.
  const cartonTime = Math.max(0, t - 31.91) - 2 * ramp(t, 35.94, 39.52)
  return (
    <div className="cm-scene cm-compare" style={{ opacity: move }}>
      <div className="cm-pack-heading" style={fly(t, 31.68, 0.77)}>
        <div className="cm-heading">
          Save <span className="cm-lime">{story.saving}</span> on one label.
        </div>
        <div className="cm-route-top">
          <LogoTile name={story.order.channel} /> Amazon Buy Shipping <span /> #{story.order.id}
        </div>
      </div>
      <div className="cm-carton" style={{ transform: 'translateY(' + (1 - move) * 85 + 'px)' }}>
        <CartonView t={cartonTime} />
      </div>
      <div className="cm-carton-info" style={fly(t, 32.43, 0.84)}>
        <span>3 × Trail Cooler</span>
        <IconArrowRight size={29} stroke={1.4} />
        <span>{story.box.inside.join(' × ')} in stock box</span>
      </div>
      <div
        className="cm-quote-table"
        style={{
          opacity: 1 - ramp(phone, 0, 0.83),
          transform:
            'translateY(' +
            (38 * (1 - move) - 88 * phone) +
            'px) scale(' +
            (1 - 0.08 * phone) +
            ')',
        }}
      >
        <div className="cm-quote-head">
          Carrier &amp; service<span>Transit</span>
          <span>Label</span>
        </div>
        {story.rates.map((r, i) => {
          const best = i === 0
          const held = r.index === story.original.index
          const k = out(t, 32.11 + i * 0.16, 32.89 + i * 0.16)
          return (
            <div
              key={i}
              className={'cm-rate' + (best ? ' cm-rate-best' : '') + (held ? ' cm-rate-held' : '')}
              style={{
                opacity: k,
                transform: 'translateX(' + (1 - k) * 82 + 'px)',
                '--highlight': sel,
              }}
            >
              <div className="cm-rate-identity">
                <LogoTile name={r.carrier} />
                <div>
                  <b>{r.carrier}</b> {r.service}
                </div>
              </div>
              <div>{r.days} days</div>
              <div className="cm-rate-price">{money(r.quote)}</div>
              {best && (
                <div className="cm-cheapest" style={{ opacity: sel }}>
                  Cheapest
                </div>
              )}
            </div>
          )
        })}
        <div className="cm-approve-quote" style={fly(t, 34.75, 0.68)}>
          <div className="cm-timing">
            <IconClock stroke={1.7} size={29} />
            {delta === 1 ? 'One day later' : delta + ' days later'}
          </div>
          <div className="cm-rate-action">
            <IconDeviceMobile size={32} stroke={1.7} />
            Review on phone
          </div>
        </div>
      </div>
      {t > 36.25 && <PhoneApproval t={t} enter={phone} />}
    </div>
  )
}

export function ShippingScene({ t }) {
  const leave = ramp(t, 41.63, 42.12)
  return (
    <div className="cm-scene" style={{ opacity: ramp(t, 28.88, 29.32) * (1 - leave) }}>
      <div className="cm-grain-grid" />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: 'scale(' + (1 + 0.08 * leave) + ')',
          transformOrigin: '20% center',
        }}
      >
        {t < 32.36 && <Exception t={t} />}
        {t > 31.54 && <Comparison t={t} />}
      </div>
    </div>
  )
}

export function RouteScene({ t }) {
  const local = Math.max(t - 42, 0)
  const step = local >= 3.4 ? 1 : 0
  const plan = story.plan
  const load = out(t, 41.93, 42.54)
  const cut = ramp(t, 48.65, 49.22)
  const next = ramp(t, 45.03, 45.65)
  return (
    <div className="cm-scene" style={{ opacity: load * (1 - cut) }}>
      <div className="cm-grain-grid" style={{ opacity: 0.45 }} />
      <div
        className="cm-cargo"
        style={{
          transform: 'translateX(' + (1 - load) * 82 + 'px) scale(' + (1 + 0.1 * cut) + ')',
        }}
      >
        <CargoView t={local} trip={plan.trips[step]} />
      </div>
      <div className="cm-cargo-copy">
        <div className="cm-small-title" style={fly(t, 41.75, 0.64)}>
          2023 Hyundai Palisade
        </div>
        <div className="cm-cargo-number" style={fly(t, 41.85, 0.75, 42)}>
          {plan.count} parcels.
        </div>
        <div className="cm-cargo-number cm-lime" style={fly(t, 42.06, 0.7, 40)}>
          Two trips.
        </div>
        <div className="cm-timetable" style={fly(t, 42.4, 0.71)}>
          {plan.trips.map((trip, i) => {
            const k = i === 0 ? 1 - next : next
            return (
              <div key={i} className="cm-trip" style={{ opacity: 0.46 + 0.54 * k }}>
                <i style={{ transform: 'scaleY(' + k + ')' }} />
                <div>
                  <strong>{trip.stops.join(' → ')}</strong>
                  <span>{clock(trip.depart)}</span>
                </div>
                <span>{trip.packages.length} parcels</span>
              </div>
            )
          })}
        </div>
        <div className="cm-finish" style={fly(t, 46.19, 0.75)}>
          <IconClock size={29} stroke={1.5} />
          Back by {clock(plan.end)}
        </div>
      </div>
    </div>
  )
}

export function Finish({ t }) {
  const pull = out(t, 48.75, 54)
  return (
    <div className="cm-scene cm-finish-frame" style={{ opacity: ramp(t, 48.97, 49.66) }}>
      <div
        className="cm-finish-photo"
        style={{ transform: 'scale(' + (1.025 + 0.072 * (1 - pull)) + ')' }}
      />
      <div className="cm-end-copy">
        <div style={fly(t, 49.14, 0.84, 34)}>
          <Logo closing />
        </div>
        <div className="cm-end-title" style={fly(t, 49.53, 0.83, 40)}>
          From first click
          <br />
          to final drop-off.
        </div>
        <div className="cm-end-sub" style={fly(t, 50.18, 0.74)}>
          Commerce Manager
        </div>
      </div>
    </div>
  )
}
