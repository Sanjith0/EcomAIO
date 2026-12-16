import React, { useMemo, useState } from 'react'
import {
  IconArrowDown,
  IconCheck,
  IconChevronLeft,
  IconChevronRight,
  IconSearch,
} from '@tabler/icons-react'
import { Brand } from '../core.jsx'
import { money, round, units } from '../model.js'
import { ParcelMark } from './ParcelArt.jsx'
import { pricedAt, revealAt, strokeProgress } from './desk.js'
import {
  boxGroups,
  dims,
  label,
  parcelText,
  rateNote,
  shapeText,
  shortSize,
  whole,
} from './present.js'

function Column({ by, onSort, name, children }) {
  return (
    <button
      className={'pf-sort pf-sort-' + name}
      onClick={() => onSort(name)}
      aria-pressed={by === name}
      aria-label={'Rank by ' + name}
    >
      {children}
      {by === name && <IconArrowDown size={13} stroke={1.7} />}
    </button>
  )
}
function PriceMark({ rate, boxes, scale }) {
  return (
    <div className="pf-cost-line" aria-hidden="true">
      <i style={{ width: (100 * (rate.quote - rate.oversize)) / scale + '%' }} />
      {rate.oversize > 0 && <span style={{ width: (100 * rate.oversize) / scale + '%' }} />}
      <b style={{ width: (100 * boxes) / scale + '%' }} />
    </div>
  )
}
function IncludedFee({ rate }) {
  if (!rate?.oversize) return null
  return (
    <span className="pf-fee-copy">
      {' · incl. ' + money(rate.oversize).replace(/\.00$/, '') + ' fee'}
    </span>
  )
}
function SizeLabel({ plan, all }) {
  const g = boxGroups(plan)
  if (g.length === 1) {
    const { box, count } = g[0]
    return (
      <>
        {count > 1 && <span className="pf-mult">{count} × </span>}
        {count > 1 ? '(' + dims(box.inside) + ')' : dims(box.inside)}
      </>
    )
  }
  if (!all)
    return (
      <>
        {dims(g[0].box.inside)}{' '}
        <span className="pf-dim-note">+ {parcelText(plan.cartons.length - 1)}</span>
      </>
    )
  return (
    <>
      {g.map(({ count, box }, i) => (
        <span className="pf-long-size" key={i}>
          {(count > 1 ? count + ' × (' + dims(box.inside) + ')' : dims(box.inside)) +
            ' · ' +
            units(box.units, 'item') +
            (count > 1 ? ' each' : '')}
        </span>
      ))}
    </>
  )
}
export function PlanTable({
  rows,
  by,
  selected,
  onSort,
  onPick,
  cheapest,
  customID,
  max,
  all = false,
  time,
}) {
  const tie = rows.filter((p) => p[by] != null && p[by] === cheapest).length > 1
  if (time != null)
    return (
      <div className="pf-table pf-compare" role="group" aria-label="Box cost comparison">
        {rows.map((p, i) => (
          <ComparisonRow
            key={p.id}
            plan={p}
            custom={p.id === customID}
            index={i}
            count={rows.length}
            win={p.total != null && p.total === cheapest}
            selected={p === selected}
            onPick={() => onPick(p)}
            time={time}
          />
        ))}
      </div>
    )
  return (
    <div
      className={'pf-table' + (all ? ' pf-all-table' : '')}
      role="group"
      aria-label="Box cost comparison"
    >
      <div className="pf-rank-row pf-headers">
        <span>Inside size (in)</span>
        <Column by={by} onSort={onSort} name="postage">
          <i />
          Postage
        </Column>
        <span className="pf-box-col">
          <i />
          Boxes
        </span>
        <Column by={by} onSort={onSort} name="total">
          Total
        </Column>
      </div>
      {rows.map((p, i) => {
        const current = p === selected,
          win = p[by] != null && p[by] === cheapest
        const name = p.id === customID ? 'Your box' : shapeText(p)
        return (
          <button
            key={p.id}
            type="button"
            data-row={i}
            title={shortSize(p) + ' in · ' + name + (p.rate ? ' · ' + label(p.rate) : '')}
            aria-pressed={current}
            onClick={() => onPick(p)}
            className={'pf-rank pf-rank-row' + (win ? ' pf-win' : '')}
          >
            <span className="pf-design">
              <ParcelMark plan={p} />
              <span className="pf-arr-info">
                <strong>
                  <SizeLabel plan={p} all={all} />
                </strong>
                <small>
                  {p.cartons.length > 1 && name.length > 25 ? parcelText(p.cartons.length) : name}
                  <IncludedFee rate={p.rate} />
                  {all && p.rate && (
                    <span>
                      {' '}
                      · {p.rate.carrier} · {units(p.rate.days, 'day')}
                    </span>
                  )}
                </small>
              </span>
            </span>
            <span className="pf-post-col">
              {p.rate ? (
                <>
                  {!all && (
                    <>
                      <Brand name={p.rate.carrier} size={19} />
                      <span className="sr-only">{label(p.rate)} postage </span>
                    </>
                  )}
                  {money(p.postage)}
                </>
              ) : (
                '—'
              )}
            </span>
            <span className="pf-box-col">{money(p.materials)}</span>
            <span className="pf-final">{p.rate ? money(p.total) : '—'}</span>
            {p.rate && <PriceMark rate={p.rate} boxes={p.materials} scale={max} />}
            {win && <span className="pf-cheap">{tie ? 'Tied low' : 'Lowest'}</span>}
            <span className="pf-dot-select" aria-hidden="true">
              {current && <IconCheck size={13} stroke={2.4} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// The ink covers the quote, not the explanation or the click target.
// Draw in the playback clock so pause, skip and reduced motion agree.
const pencil = [
  'M2 8 C90 4 177 6.8 252 6 S462 3 598 4',
  'M2 7 Q106 5 187 6 C327 9 463 3 598 4.5',
  'M2 8 Q87 4 251 6 C387 7 496 3 598 3.2',
]

function Strike({ index, amount }) {
  if (!amount) return null
  return (
    <svg className="pf-strike" viewBox="0 0 600 12" preserveAspectRatio="none" aria-hidden="true">
      <path
        d={pencil[(index - 1) % pencil.length]}
        pathLength="1"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="2.5"
        strokeDasharray="1"
        strokeDashoffset={1 - amount}
      />
    </svg>
  )
}

function BoxNote({ plan }) {
  if (!plan.rate) return 'No eligible rate'
  if (plan.rate.oversize)
    return <span className="pf-fee-copy">{money(plan.rate.oversize)} length fee</span>
  return plan.cartons.length > 1 ? units(plan.cartons.length, 'shipping label') : 'No length fee'
}

function ComparisonRow({ plan, rate, custom, index, count, win, selected, onPick, time }) {
  const quoted = rate ?? plan.rate
  const total = rate ? round(rate.quote + plan.materials) : plan.total
  const ink = win || !plan.rate ? 0 : strokeProgress(time, index, count, !!rate)
  const winner = win && (time == null || time >= (rate ? pricedAt : revealAt))
  const name = rate ? label(rate) : custom ? 'Your box' : shapeText(plan)
  const title = quoted
    ? label(quoted) +
      ' · ' +
      units(quoted.days, 'day') +
      ' · ' +
      money(quoted.quote) +
      ' postage + ' +
      money(plan.materials) +
      ' packaging'
    : undefined
  return (
    <button
      type="button"
      data-row={index}
      title={title}
      className={'pf-rank pf-compare-row' + (winner ? ' pf-win' : '')}
      data-state={winner ? 'winner' : ink === 1 ? 'out' : ink > 0 ? 'cut' : 'pending'}
      aria-pressed={selected}
      onClick={onPick}
      disabled={rate && !rate.eligible}
    >
      <span className="pf-compare-icon">
        {rate ? <Brand name={rate.carrier} size={31} /> : <ParcelMark plan={plan} />}
      </span>
      <span className="pf-compare-body">
        <span className="pf-compare-price">
          <strong>{name}</strong>
          {winner && (
            <span className="pf-lowest">
              <IconCheck size={15} />
              {rate ? 'Cheapest' : 'Lowest cost'}
            </span>
          )}
          {rate && <span className="pf-days">{units(rate.days, 'day')}</span>}
          <b className="pf-final">{total == null ? '—' : money(total)}</b>
          <Strike index={index} amount={ink} />
        </span>
        <span className="pf-compare-note">
          {rate ? (
            <>
              <span>{rateNote(plan, rate)}</span>
              {time == null && !win && (
                <span className="pf-label-quote">{money(rate.quote)} postage</span>
              )}
            </>
          ) : (
            <>
              <span>
                <SizeLabel plan={plan} />
                {boxGroups(plan).length === 1 ? ' in' : ''}
              </span>
              <BoxNote plan={plan} />
            </>
          )}
        </span>
      </span>
    </button>
  )
}

export function CarrierTable({ plan, onRate, chosen, time }) {
  const ordered = [...plan.rates].sort((a, b) => Number(b.eligible) - Number(a.eligible))
  return (
    <div
      className="pf-table pf-carriers pf-compare"
      role="group"
      aria-label="Carrier rate comparison"
    >
      {ordered.map((r, i) => (
        <ComparisonRow
          key={r.index}
          plan={plan}
          rate={r}
          index={i}
          count={ordered.length}
          win={r.eligible && r.quote === plan.postage}
          selected={chosen === r}
          onPick={() => onRate(r.index)}
          time={time}
        />
      ))}
    </div>
  )
}

export function AllPlans({ rows, select, by, chosen, onSort, customID, settings, rejected }) {
  const [ship, setShip] = useState(0)
  const [term, setTerm] = useState('')
  const [page, jump] = useState(0)
  const shorten = (s) => s.toLowerCase().replace(/[ ×x,]+/g, 'x')
  const found = useMemo(() => {
    const query = shorten(term.trim())
    return rows.filter((p) => {
      if (ship && p.cartons.length !== ship) return false
      if (!query) return true
      return (
        p.cartons.some(
          (b) => b.inside.join('x').includes(query) || b.id.toLowerCase().includes(query),
        ) ||
        shorten(shapeText(p)).includes(query) ||
        (p.rate && shorten(label(p.rate)).includes(query))
      )
    })
  }, [term, ship, rows])
  const choices = [...new Set(rows.map((p) => p.cartons.length))].sort((a, b) => a - b)
  const pages = Math.ceil(found.length / 8)
  const batch = found.slice(page * 8, page * 8 + 8)
  const max = Math.max(...batch.map((p) => p.total))
  const goTo = (k) => {
    jump(k)
    document.querySelector('.pf-dialog-body')?.scrollTo(0, 0)
  }
  return (
    <>
      <p className="pf-helper">
        Each row uses the cheapest service that meets your delivery limit. Select a row to see the
        fit and compare all four services.
      </p>
      <div className="pf-find">
        <label>
          <IconSearch size={18} />
          <input
            value={term}
            type="search"
            aria-label="Search box sizes or services"
            placeholder="Size, layout or carrier"
            onChange={(e) => {
              setTerm(e.target.value)
              jump(0)
            }}
          />
        </label>
        <select
          aria-label="Number of boxes"
          value={ship}
          onChange={(e) => {
            setShip(+e.target.value)
            jump(0)
          }}
        >
          <option value={0}>Any number of boxes</option>
          {choices.map((n) => (
            <option key={n} value={n}>
              {parcelText(n)}
            </option>
          ))}
        </select>
      </div>
      {rejected.length > 0 && (
        <div className="pf-missed">
          Too small with this padding: {rejected.map((b) => dims(b.inside) + ' in').join(', ')}.
        </div>
      )}
      <div className="pf-paging">
        <span role="status">
          {whole(found.length)} of {whole(rows.length)} plans ·{' '}
          {settings.mode === 'stock' ? 'Stock boxes' : 'Made to fit'}
        </span>
        {pages > 1 && (
          <>
            <button
              aria-label="Previous page of plans"
              disabled={!page}
              onClick={() => goTo(page - 1)}
            >
              <IconChevronLeft size={19} />
            </button>
            <span>
              {page + 1} / {pages}
            </span>
            <button
              aria-label="Next page of plans"
              disabled={page === pages - 1}
              onClick={() => goTo(page + 1)}
            >
              <IconChevronRight size={19} />
            </button>
          </>
        )}
      </div>
      {batch.length ? (
        <PlanTable
          rows={batch}
          by={by}
          onSort={(s) => {
            jump(0)
            onSort(s)
          }}
          selected={chosen}
          onPick={select}
          cheapest={rows[0]?.[by]}
          max={max}
          customID={customID}
          all
        />
      ) : (
        <p className="pf-helper">
          No matching plans. Clear the search or try a different number of boxes.
        </p>
      )}
    </>
  )
}
