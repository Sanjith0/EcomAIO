import React, { useState } from 'react'
import {
  IconRoute,
  IconBuildingWarehouse,
  IconSettings,
  IconCar,
  IconCalendarEvent,
  IconCheck,
  IconMapPin,
  IconArrowRight,
  IconAlertTriangle,
  IconPackage,
  IconClock,
} from '@tabler/icons-react'
import {
  Action,
  I,
  useShop,
  Brand,
  Tag,
  RefLink,
  Next,
  Once,
  Segs,
  Select,
  imagePath,
  ListLine,
  PanelTitle,
  Status,
  Picture,
} from './core.jsx'
import { presets } from './cargo.js'
import LoadDiagram, { carrierColors } from './LoadDiagram.jsx'
import {
  planFor,
  clock,
  drivers,
  stops,
  round,
  dimsText,
  boxFor,
  num,
  units,
  heldId,
} from './model.js'

const specsUrl =
  'https://www.hyundainews.com/assets/documents/original/50303-2023PalisadeProductSpecs20220630.pdf'
const manualUrl =
  'https://owners.hyundaiusa.com/content/dam/hyundai/us/myhyundai/manuals/glovebox-manual/2023/palisade/2023-Palisade-Owners-Manual.pdf'
export function VehicleSettings() {
  const { s, orders, change, close } = useShop()
  const [draft, set] = useState({ ...s.bay })
  const defs = [
    ['length', 'Length', 'in', 100],
    ['width', 'Width', 'in', 72],
    ['height', 'Height', 'in', 60],
    ['payload', 'Available payload', 'lb', 2000],
  ]
  const zone = (draft.length * draft.width * draft.height) / 1728
  const valid =
    defs.every(([k, _, __, max]) => draft[k] >= (k === 'payload' ? 1 : 0.25) && draft[k] <= max) &&
    zone <= draft.spec
  const preview = valid ? planFor(orders, { ...s, bay: draft }) : null
  return (
    <>
      <div className="modal-body stack">
        <div className="vehicle-id">
          <img src={imagePath('dispatch.webp')} alt="" />
          <div>
            <h3>2023 Hyundai Palisade</h3>
            <span className="muted">Rectangular cargo estimate</span>
          </div>
        </div>
        <div className="field">
          <span>Seat configuration</span>
          <Select
            label="Seat configuration"
            value={draft.name}
            onChange={(v) => set({ ...presets.find((p) => p.name === v), payload: draft.payload })}
          >
            {presets.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </Select>
        </div>
        <p>
          Enter a clear, usable space you have measured, including the hatch opening. Defaults are
          examples, not factory measurements.
        </p>
        <div className="vehicle-inputs">
          {defs.map(([key, label, unit, max]) => (
            <div className="field" key={key}>
              <label htmlFor={'bay-' + key}>{label}</label>
              <div className="numeric">
                <input
                  id={'bay-' + key}
                  value={draft[key]}
                  step="any"
                  min={key === 'payload' ? 1 : 0.25}
                  max={max}
                  type="number"
                  onChange={(e) =>
                    set({ ...draft, [key]: e.target.value === '' ? '' : +e.target.value })
                  }
                />
                <span>{unit}</span>
              </div>
            </div>
          ))}
        </div>
        {valid ? (
          <>
            <div className="ledger">
              <ListLine label="Published cargo volume">{draft.spec} ft³</ListLine>
              <ListLine label="Modeled usable zone">{zone.toFixed(1)} ft³</ListLine>
              <ListLine label="Proposed load" em>
                {units(preview.trips.length, 'trip')} · {preview.unplaced.length} unplaced
              </ListLine>
            </div>
            <p className="muted detail">
              The fit test checks rotation, space, support and weight for each box. It assumes
              stackable, prepacked goods. Check the door placard, passengers, existing cargo,
              visibility and securement before driving.
            </p>
          </>
        ) : (
          <p className="warning" role="alert">
            Use 0.25 to 100 in for length, 0.25 to 72 in for width and 0.25 to 60 in for height.
            Stay within {draft.spec} ft³ of cargo volume and enter a payload from 1 to 2,000 lb.
          </p>
        )}
        <div className="row wrap">
          <RefLink url={specsUrl}>Hyundai specifications</RefLink>
          <RefLink url={manualUrl}>Owner’s manual</RefLink>
        </div>
      </div>
      <div className="modal-actions btn-row">
        <button className="btn" onClick={() => set({ ...presets[0] })}>
          Defaults
        </button>
        <button
          className="btn primary"
          disabled={!valid}
          onClick={() => {
            change({ bay: draft })
            close('Load plan and calendar recalculated')
          }}
        >
          Apply vehicle settings
        </button>
      </div>
    </>
  )
}

function Schedule({ onTrip }) {
  const { s, plan, change } = useShop()
  const [person, setPerson] = useState('Everyone')
  const filter = s.staff === 1 ? 'Everyone' : person
  return (
    <>
      <section className="card panel calendar">
        <PanelTitle
          action={
            <button
              className={'btn ' + (s.cal ? '' : 'primary')}
              onClick={() =>
                change(
                  { cal: !s.cal },
                  s.cal
                    ? 'Blocks removed from the demo calendar'
                    : 'Demo calendar blocked for this batch',
                )
              }
            >
              {s.cal ? 'Remove demo blocks' : 'Block demo calendar'}
            </button>
          }
          subtitle="Tuesday, Dec 15 · Central time · No live invites"
        >
          Team calendar
        </PanelTitle>
        <div className="cal-tools">
          <div className="field">
            <label>Start packing</label>
            <Select label="Start packing" value={s.shift} onChange={(v) => change({ shift: +v })}>
              {[645, 660, 675, 690, 720, 750, 780, 840].map((n) => (
                <option key={n} value={n}>
                  {clock(n)}
                </option>
              ))}
            </Select>
          </div>
          <div className="field">
            <label>Packing team</label>
            <Select label="Packing team" value={s.staff} onChange={(v) => change({ staff: +v })}>
              <option value="2">Alex &amp; Sam</option>
              <option value="1">Alex only</option>
            </Select>
          </div>
          <div className="field">
            <label>Time per carton</label>
            <Select label="Packing speed" value={s.pace} onChange={(v) => change({ pace: +v })}>
              {[2, 3, 4, 5, 6, 8, 10].map((n) => (
                <option value={n} key={n}>
                  {n} min
                </option>
              ))}
            </Select>
          </div>
          <div className="cal-estimate">
            <span>Estimated finish</span>
            <strong>{clock(plan.end)}</strong>
          </div>
        </div>
        <div className="cal-intro">
          <Segs
            label="Employee calendar"
            items={
              s.staff > 1
                ? [
                    ['Everyone', 'Everyone'],
                    ['Alex', 'Alex'],
                    ['Sam', 'Sam'],
                  ]
                : [['Everyone', 'Alex']]
            }
            value={filter}
            onChange={setPerson}
          />
          <Tag type={s.cal ? 'good' : 'neutral'}>
            {s.cal ? 'Auto-blocked in demo' : 'Preview only'}
          </Tag>
        </div>
        {plan.end > 990 && (
          <div className="notice warn">
            <I as={IconAlertTriangle} />
            This plan runs past the demo’s 4:30 PM buffer. Check carrier cutoffs and reschedule
            before confirming.
          </div>
        )}
        <div className="cal-agenda">
          {plan.blocks
            .filter((b) => filter === 'Everyone' || b.name === filter)
            .map((b, i) => {
              const inner = (
                <>
                  <div className="cal-time">
                    <b>{clock(b.start)}</b>
                    <span>{clock(b.end)}</span>
                  </div>
                  <div className="cal-employee">
                    <span className={'initial ' + b.name}>{b.name[0]}</span>
                    {b.name}
                  </div>
                  <div className="cal-task">
                    <strong>{b.label}</strong>
                    <span>{b.desc}</span>
                  </div>
                  <div className="cal-duration">{b.end - b.start} min</div>
                  <Next />
                </>
              )
              if (b.ids)
                return (
                  <details key={b.name + i}>
                    <summary className="cal-block">{inner}</summary>
                    <p className="assigned">
                      Assigned orders: {b.ids.map((id) => '#' + id).join(', ')}
                    </p>
                  </details>
                )
              return (
                <button className="cal-block" onClick={() => onTrip(b.trip)} key={b.name + i}>
                  {inner}
                </button>
              )
            })}
          {!plan.blocks.some((b) => filter === 'Everyone' || b.name === filter) && (
            <div className="empty">No work remaining for this employee.</div>
          )}
        </div>
        <Once title="How volume becomes time">
          <p>
            Packing queue: {units(plan.pack, 'order')} for {units(s.staff, 'packer')}. Loading
            starts after the last packing block. Each trip takes 3 minutes to prepare plus 45
            seconds per carton rounded up to whole minutes.
          </p>
          <p>
            Sample drive times run 6–12 minutes per leg. Each handoff takes 4 minutes plus a minute
            for every 3 packages, rounded up. Changes to orders or vehicle settings rebuild these
            blocks. No live traffic or employee availability was checked.
          </p>
        </Once>
      </section>
    </>
  )
}

function Route({ trip, idx, selected, highlight }) {
  return (
    <section className="card panel route-panel">
      <PanelTitle subtitle={'Richardson, TX · ' + trip.duration + ' min including loading'}>
        Drop-off route
      </PanelTitle>
      <div className="route-track">
        <div className="route-point">
          <div className="stop-icon">
            <I as={IconBuildingWarehouse} size={20} />
          </div>
          <div>
            <div className="spread">
              <h3>Leave warehouse</h3>
              <span>{clock(trip.depart)}</span>
            </div>
            <p>
              Load at {clock(trip.start)} · {units(trip.packages.length, 'package')}
            </p>
          </div>
        </div>
        {trip.route.map((r, i) => {
          const info = stops[r.key]
          return (
            <div key={r.key} className="route-segment">
              <div className="leg">
                <span>{r.drive} min drive</span>
              </div>
              <div className="route-point">
                <div className="stop-icon">
                  {r.key === 'Depot' ? (
                    <I as={IconBuildingWarehouse} size={20} />
                  ) : (
                    <Brand name={r.key} size={22} />
                  )}
                </div>
                <div>
                  <div className="spread">
                    <h3>{r.key === 'Depot' ? 'Return to warehouse' : info.name}</h3>
                    <span>{clock(r.arrival)}</span>
                  </div>
                  {r.key !== 'Depot' && (
                    <>
                      <RefLink url={info.url}>{info.address}</RefLink>
                      <details className="packages-at">
                        <summary>
                          {r.packages.length} {r.packages.length === 1 ? 'package' : 'packages'} ·{' '}
                          {r.drop} min stop <Next />
                        </summary>
                        <div>
                          {r.packages.map((p) => (
                            <button
                              key={p.id}
                              aria-pressed={p.id === selected}
                              onClick={() => highlight(selected === p.id ? null : p.id)}
                            >
                              #{p.id}
                            </button>
                          ))}
                        </div>
                      </details>
                    </>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      <p className="footnote">
        The first stop’s boxes come out first. Locations are real; drive and handoff times are
        examples. Check drop-off limits and cutoffs before leaving.
      </p>
    </section>
  )
}
function Manifest({ trip, idx, selected, highlight }) {
  const { orders, open, change, s } = useShop()
  const items = [...trip.packages].reverse()
  const all = items.every((x) => x.packed)
  function mark() {
    change(
      { packed: { ...s.packed, ...Object.fromEntries(items.map((p) => [p.id, !all])) } },
      all ? 'Trip returned to packing' : 'Trip packed. Team time recalculated.',
    )
  }
  return (
    <section className="card panel manifest">
      <PanelTitle
        subtitle="Load from the first row down. Select a package to locate it in the vehicle."
        action={
          <button className="btn" onClick={mark}>
            {all ? 'Undo packing' : 'Mark trip packed'}
          </button>
        }
      >
        Trip {idx + 1} manifest
      </PanelTitle>
      <div className="manifest-head">
        <span>Load</span>
        <span>Order</span>
        <span className="manifest-hide">Carton (in)</span>
        <span>Drop-off</span>
        <span>Status</span>
        <span />
      </div>
      {items.map((p, i) => {
        const o = orders.find((o) => o.id === p.id)
        return (
          <div key={p.id} className={'manifest-row ' + (p.id === selected ? 'active' : '')}>
            <button
              className="manifest-item"
              onClick={() => {
                highlight(p.id === selected ? null : p.id)
                document.querySelector('.cargo-panel')?.scrollIntoView({ block: 'start' })
              }}
              aria-pressed={p.id === selected}
            >
              <span>{i + 1}</span>
              <span className="row">
                <Picture size={32} item={o.product} />
                <span className="mono">#{p.id}</span>
              </span>
              <span className="manifest-hide">{boxFor(o.qty).inside.join(' × ')}</span>
              <span className="carrier-key">
                <i style={{ background: carrierColors[p.carrier] }} />
                {p.carrier}
              </span>
              <Status value={o.stage} />
            </button>
            <button
              aria-label={'Order ' + p.id + ' details'}
              className="icon-button"
              onClick={() => open('order', p.id)}
            >
              <Next />
            </button>
          </div>
        )
      })}
    </section>
  )
}
export default function Dispatch({ options }) {
  const { s, plan, open, go } = useShop()
  const [view, show] = useState(options.tab || 'load')
  // A replay is not an approval. Follow the featured order only once it
  // actually has a place in this workspace's plan, until a trip is chosen.
  const [tripId, select] = useState(options.fromStudio ? null : options.trip || 0)
  const [focus, highlight] = useState(options.fromStudio ? heldId : options.id || null)
  const [angle, setAngle] = useState(options.fromStudio ? 'Vehicle' : '3D')
  const { trips, unplaced } = plan
  const requested = tripId ?? trips.findIndex((t) => t.packages.some((p) => p.id === heldId))
  const idx = Math.max(0, Math.min(requested, trips.length - 1)),
    trip = trips[idx]
  const chooseTrip = (i) => {
    select(i)
    highlight(null)
    show('load')
  }
  return (
    <>
      <div className="dispatch-heading">
        <Segs
          label="Dispatch view"
          items={[
            ['load', 'Loads & routes'],
            ['calendar', 'Team calendar'],
          ]}
          value={view}
          onChange={show}
        />
        <button className="btn" onClick={() => open('vehicle')}>
          <I as={IconSettings} />
          Vehicle settings
        </button>
      </div>
      <section className="card vehicle-summary">
        <div className="vehicle-id">
          <img src={imagePath('dispatch.webp')} alt="" />
          <div>
            <h3>2023 Hyundai Palisade</h3>
            <p>
              {s.bay.name} · {dimsText([s.bay.length, s.bay.width, s.bay.height])}
            </p>
          </div>
        </div>
        <div>
          <b>{plan.count}</b>
          <span>Packages</span>
        </div>
        <div>
          <b>{plan.pack}</b>
          <span>To pack</span>
        </div>
        <div>
          <b>{trips.length}</b>
          <span>Trips</span>
        </div>
        <div>
          <b>{clock(plan.end)}</b>
          <span>Finish</span>
        </div>
      </section>
      {unplaced.length > 0 && (
        <div className="notice warn">
          <I as={IconAlertTriangle} />
          <div>
            <strong>
              {units(unplaced.length, 'package')} won’t fit the current vehicle settings
            </strong>
            <p>
              {unplaced.map((p) => '#' + p.id).join(', ')}. These are excluded from travel. Change
              the seating layout, review your payload or arrange a separate pickup.
            </p>
          </div>
        </div>
      )}
      {view === 'calendar' ? (
        <Schedule onTrip={chooseTrip} />
      ) : (
        <>
          <div className="trip-options">
            <div className="trip-list" role="group" aria-label="Select a trip">
              {trips.map((t, i) => (
                <button key={i} aria-pressed={i === idx} onClick={() => chooseTrip(i)}>
                  Trip {i + 1} <span>· {units(t.packages.length, 'package')}</span>
                </button>
              ))}
            </div>
            {s.rate == null && (
              <button className="held-link" onClick={() => open('review', 'rate')}>
                {options.fromStudio ? 'Review #' + heldId + ' · Still on hold' : '1 order on hold'}{' '}
                <Next />
              </button>
            )}
          </div>
          {trip ? (
            <>
              <div className="two-col load-grid">
                <section className="card panel cargo-panel">
                  <PanelTitle
                    subtitle={
                      units(trip.packages.length, 'carton') +
                      ' · ' +
                      round(trip.weight) +
                      ' lb of ' +
                      s.bay.payload +
                      ' lb available'
                    }
                    action={
                      <span className="load-badge">
                        {Math.round(100 * trip.utilization)}% of zone
                      </span>
                    }
                  >
                    Trip {idx + 1} load
                  </PanelTitle>
                  <LoadDiagram
                    key={idx + '-' + s.bay.name}
                    trip={trip}
                    bay={s.bay}
                    angle={angle}
                    setAngle={setAngle}
                    highlight={focus}
                    onHighlight={highlight}
                  />
                </section>
                <Route trip={trip} idx={idx} selected={focus} highlight={highlight} />
              </div>
              <p className="footnote">
                Illustrative fit, not a maximum capacity. This model tries carrier loading orders
                and rotations to reduce trips and visits. It uses exterior sizes with tolerance and
                an assumed rectangular space, not published cargo volume alone.{' '}
                <button className="inline-act" onClick={() => open('vehicle')}>
                  Verify your measurements
                </button>
              </p>
              <Manifest trip={trip} idx={idx} selected={focus} highlight={highlight} />
            </>
          ) : (
            <div className="card empty">
              <p>No trips in the current setup.</p>
              <button className="btn" onClick={() => open('vehicle')}>
                Edit vehicle
              </button>
            </div>
          )}
        </>
      )}
    </>
  )
}
