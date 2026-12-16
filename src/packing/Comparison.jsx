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
import { ramp } from '../studio/story.js'
import { boxGroups, dims, label, parcelText, shapeText, shortSize, whole } from './present.js'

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
function PriceMark({ rate, boxes, scale, progress = 1 }) {
  return (
    <div
      className="pf-cost-line"
      aria-hidden="true"
      style={{ transform: 'scaleX(' + progress + ')' }}
    >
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
        const progress = time == null ? 1 : ramp(time, 3.5 + i * 0.55, 6.55 + i * 0.25)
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
            {p.rate && (
              <PriceMark rate={p.rate} boxes={p.materials} scale={max} progress={progress} />
            )}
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

export function CarrierTable({ plan, onRate, chosen, time }) {
  const rows = plan.rates,
    max = Math.max(...rows.map((r) => r.quote)) + plan.materials
  const ordered = [...rows].sort((a, b) => Number(b.eligible) - Number(a.eligible))
  return (
    <div className="pf-table pf-carriers" role="group" aria-label="Carrier rate comparison">
      <div className="pf-rank-row pf-headers">
        <span>Carrier &amp; service</span>
        <span>Transit</span>
        <span>Postage</span>
        <span>Total</span>
      </div>
      {ordered.map((r, i) => {
        const win = r.eligible && r.quote === plan.postage,
          current = chosen === r
        return (
          <button
            type="button"
            key={r.index}
            data-row={i}
            className={'pf-rank-row pf-rank' + (win ? ' pf-win' : '')}
            onClick={() => onRate(r.index)}
            aria-pressed={current}
            disabled={!r.eligible}
          >
            <span className="pf-design">
              <span className="pf-svc">
                <Brand name={r.carrier} size={31} />
              </span>
              <span className="pf-arr-info">
                <strong>
                  {r.carrier} <span>{r.service}</span>
                </strong>
                <small>
                  {!r.eligible ? (
                    'Misses deadline'
                  ) : (
                    <>
                      {r.billable.reduce((a, b) => a + b, 0) + ' lb billed'}
                      {r.oversize ? (
                        <IncludedFee rate={r} />
                      ) : (
                        ' · ' + units(r.billable.length, 'label')
                      )}
                    </>
                  )}
                </small>
              </span>
            </span>
            <span>{units(r.days, 'day')}</span>
            <span>{money(r.quote)}</span>
            <span className="pf-final">{money(round(r.quote + plan.materials))}</span>
            <PriceMark
              rate={r}
              boxes={plan.materials}
              scale={max}
              progress={time == null ? 1 : ramp(time, 9.84 + i * 0.28, 11.48 + i * 0.28)}
            />
            {win && <span className="pf-cheap">Cheapest</span>}
            <span className="pf-dot-select" aria-hidden="true">
              {current && <IconCheck size={13} stroke={2.4} />}
            </span>
          </button>
        )
      })}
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
