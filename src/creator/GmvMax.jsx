import React, { useMemo, useRef } from 'react'
import {
  IconArrowRight,
  IconCheck,
  IconCircleMinus,
  IconPlayerPause,
  IconPlayerPlay,
  IconTrendingUp,
} from '@tabler/icons-react'
import { I, Next, imagePath, useShop } from '../core.jsx'
import { SwarmLayer, SwarmMark } from '../swarm/SwarmLayer.jsx'
import { duration, useOutreachRun } from './outreach.js'
import { gmvReview, gmvRules } from './gmv.js'
import './gmv-max.css'

const dollars = (value) => '$' + value.toLocaleString('en-US')
const percent = (ratio) => Math.round(100 * ratio) + '%'
const conversion = (ratio) => (100 * ratio).toFixed(1) + '%'
const checkAds = 4.4
const splitBudget = 6.4
const emptyDraft = {}

// Work from opposite ends of the ranking so each reader can point at its own
// evidence. The second pair follows the actual recommendations, including edits.
function cursors(rows) {
  function reader(label, field, list, start, end) {
    const clicks = list.map((_, i) => start + ((i + 0.6) * (end - start)) / list.length)
    const track = [[start, '.gmv-controls']]
    list.forEach(({ id }, i) => {
      const target = '.gmv-video-' + id + ' .gmv-' + field
      track.push([clicks[i], target, 0.78, 0.6], [clicks[i] + 0.23, target, 0.78, 0.6])
    })
    return { label, start, end, clicks, track }
  }
  const flagged = rows.filter((v) => v.reason)
  const paid = reader('Paid ads', 'decision', flagged, checkAds, splitBudget)
  const agents = [
    reader('Conversion', 'conversion', rows, 0, checkAds),
    reader('Watch time', 'hold', [...rows].reverse(), 0.2, checkAds),
    paid,
    reader(
      'Budget',
      'amount',
      rows.filter((v) => v.action === 'boost' || v.action === 'keep'),
      splitBudget,
      duration,
    ),
  ]
  const decisionAt = new Map(flagged.map(({ id }, i) => [id, paid.clicks[i]]))
  return { agents, decisionAt }
}

function Clip({ row, budget, showDecision, showBudget, active, toggle }) {
  const { open } = useShop()
  const { id, name, title, product, action, reason, before, after } = row
  const excluded = action === 'exclude'
  const outcome = showDecision && excluded ? 'exclude' : showBudget ? action : undefined
  const decision =
    outcome === 'keep'
      ? 'Budget unchanged'
      : outcome === 'review'
        ? 'Needs review'
        : showBudget
          ? 'Proposed budget'
          : 'Daily budget'
  const edit = excluded ? 'Keep in ads' : 'Exclude from ads'
  return (
    <li className={'gmv-video-' + id} data-action={outcome}>
      <button
        className="gmv-inspect"
        aria-label={'Inspect ' + name + '’s video: ' + title}
        disabled={active}
        onClick={() => open('video', id)}
      >
        <span className="gmv-cover">
          <img src={imagePath('camp' + id + '.webp')} width="372" height="850" alt="" />
          {(outcome === 'exclude' || outcome === 'boost') && (
            <span className="gmv-verdict" aria-hidden="true">
              <I as={excluded ? IconCircleMinus : IconTrendingUp} size={18} />
              {excluded ? 'Excluded from ads' : 'Boost'}
            </span>
          )}
        </span>
        <strong>
          {name} <Next />
        </strong>
        <span>{product}</span>
      </button>
      <dl>
        <div>
          <dt>Orders</dt>
          <dd>{row.orders}</dd>
        </div>
        <div className="gmv-conversion" data-low={showDecision && reason === 'conversion'}>
          <dt>Conversion</dt>
          <dd>{conversion(row.conversion)}</dd>
        </div>
        <div className="gmv-hold" data-low={showDecision && reason === 'retention'}>
          <dt>Watched 6s</dt>
          <dd>{percent(row.hold)}</dd>
        </div>
      </dl>
      <div className="gmv-decision">
        {outcome === 'boost' && <span className="sr-only">Boost video. </span>}
        {outcome === 'exclude' && <span className="sr-only">Excluded from ads. </span>}
        {decision}
      </div>
      <div className="gmv-amount">
        <span>{dollars(before)}</span>
        {showBudget && before !== after && (
          <>
            <I as={IconArrowRight} />
            <span className="sr-only">to</span>
            <strong>{dollars(after)}</strong>
          </>
        )}
        <small>/day</small>
      </div>
      <div className="gmv-bar" aria-hidden="true">
        <span style={{ transform: 'scaleX(' + (showBudget ? after : before) / budget + ')' }} />
      </div>
      {showDecision && reason && (
        <p className="gmv-reason">
          {reason === 'retention'
            ? 'Only ' + percent(row.hold) + ' watched 6 seconds.'
            : 'Only ' + conversion(row.conversion) + ' of clicks led to orders.'}
        </p>
      )}
      {showBudget && reason && !active && (
        <button
          className="btn gmv-edit"
          aria-label={edit + ': ' + name + '’s video'}
          onClick={() => toggle(id)}
        >
          {edit}
        </button>
      )}
    </li>
  )
}

export function GmvMax({ value = emptyDraft, onChange, scout }) {
  const { motion } = useShop()
  const control = useRef(null)
  const { kept = [], staged, reviewed } = value
  const review = useMemo(() => gmvReview(value), [value])
  const { rows, budget, moved } = review
  const { agents, decisionAt } = useMemo(() => cursors(rows), [rows])
  const finish = () => onChange({ ...value, staged: true })
  const run = useOutreachRun(motion?.gmvTime, finish)
  const { time, active, paused } = run
  const done = !active && (staged || time >= duration)
  const showDecision = done || time >= checkAds
  const showBudget = done || time >= splitBudget
  const recipients = rows.filter((v) => v.action === 'boost').map((v) => v.name.split(' ')[0])

  function toggle(id) {
    onChange({
      ...value,
      kept: kept.includes(id) ? kept.filter((item) => item !== id) : [...kept, id],
      reviewed: false,
    })
  }

  function skip() {
    run.cancel()
    finish()
    control.current.focus()
  }

  const step = paused
    ? 'Liveswarm paused'
    : !showDecision
      ? 'Checking conversion and six-second views.'
      : !showBudget
        ? 'Reviewing videos for paid promotion.'
        : 'Balancing the daily budget.'
  const allocation = moved
    ? 'Shift ' + dollars(moved) + '/day to ' + recipients.join(' and ') + '.'
    : 'All four videos keep their original budgets.'
  const status = done
    ? (reviewed ? 'Draft reviewed' : 'Draft ready') + ' · ' + allocation
    : 'Review how to split ' + dollars(budget) + '/day across four videos.'

  return (
    <section className="gmv" aria-label="GMV Max video review">
      <header className="grow-header">
        <div>
          <h2>Top affiliates</h2>
          <p role="status">
            {active ? step : 'Maya drove ' + rows[0].orders + ' orders for this cooler last week.'}
          </p>
        </div>
        <div className="gmv-controls">
          <span className="gmv-cap">Draft · {dollars(budget)}/day cap</span>
          <button
            ref={control}
            className={active || done ? 'btn' : 'btn primary'}
            onClick={active ? run.toggle : run.start}
          >
            {active ? (
              <>
                <I as={paused ? IconPlayerPlay : IconPlayerPause} /> {paused ? 'Resume' : 'Pause'}
              </>
            ) : (
              <>
                <SwarmMark size={20} /> {done ? 'Replay Liveswarm' : 'Run Liveswarm'}
              </>
            )}
          </button>
          {active && (
            <button className="btn" onClick={skip}>
              Skip to result
            </button>
          )}
        </div>
      </header>
      <div className="gmv-progress" aria-hidden="true">
        {active && <span style={{ transform: 'scaleX(' + time / duration + ')' }} />}
      </div>
      <ol aria-label="Videos ranked by click-to-order conversion" aria-busy={active}>
        {rows.map((row) => (
          <Clip
            key={row.id}
            row={row}
            budget={budget}
            showDecision={showBudget || (decisionAt.has(row.id) && time >= decisionAt.get(row.id))}
            showBudget={showBudget}
            active={active}
            toggle={toggle}
          />
        ))}
      </ol>
      <footer>
        <div className="grow-header">
          <div>
            <h3 aria-live="polite" aria-atomic="true">
              {status}
            </h3>
            <p>
              Sample draft only. The daily cap stays at {dollars(budget)}. No ads, organic posts or
              commissions change.
            </p>
          </div>
          {done && (
            <div className="gmv-controls">
              <button
                className="btn"
                onClick={() => {
                  onChange({})
                  control.current.focus()
                }}
              >
                Reset draft
              </button>
              <button
                className={reviewed ? 'btn' : 'btn primary'}
                onClick={() => onChange({ ...value, reviewed: !reviewed })}
              >
                {!reviewed && <I as={IconCheck} />}
                {reviewed ? 'Undo review' : 'Mark as reviewed'}
              </button>
            </div>
          )}
        </div>
        <div className="grow-header">
          <p>
            Dec 9–15 · Videos ranked by orders per product click. To qualify for a boost in this
            sample, a video needs at least {gmvRules.clicks} clicks, {percent(gmvRules.conversion)}{' '}
            conversion and {percent(gmvRules.hold)} of viewers watching for 6 seconds.
          </p>
          <button className="btn" onClick={scout}>
            Find creators like Maya <I as={IconArrowRight} />
          </button>
        </div>
      </footer>
      {active && <SwarmLayer agents={agents} time={time} />}
    </section>
  )
}
