import React, { useEffect, useRef, useState } from 'react'
import { line, curveMonotoneX, area } from 'd3-shape'
import {
  IconArrowRight,
  IconArrowUpRight,
  IconCalendarTime,
  IconChevronDown,
  IconInfoCircle,
  IconTruckDelivery,
  IconChevronRight,
  IconPlayerPlayFilled,
} from '@tabler/icons-react'
import { money, dateLabel, clock, stats, history, archives, num, round, sum } from './model.js'
import { Action, PanelTitle, Option, I, Diff, useShop, imagePath, Pop, Next } from './core.jsx'
import { OrderTable } from './Orders.jsx'
import { ReviewList } from './Review.jsx'
import { prospects } from './prospects.js'
import { duration, clockText } from './studio/story.js'

function Spark({ series, positive }) {
  const min = Math.min(...series),
    max = Math.max(...series)
  const coordY = (x) => 26 - (22 * (x - min)) / (max - min || 1)
  const coordX = (_, i) => (i * 78) / (series.length - 1) + 2
  return (
    <svg
      aria-hidden="true"
      className={'spark ' + (positive ? 'pos' : 'neg')}
      viewBox="0 0 82 30"
      preserveAspectRatio="none"
    >
      <path
        d={line().curve(curveMonotoneX).x(coordX).y(coordY)(series)}
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        fill="none"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
function Summary() {
  const { s, orders, range, playDemo, go } = useShop()
  const drafts = prospects.filter((p) => !s.growth.approved?.includes(p.code)).length
  const ds = [stats(orders), ...history.slice(1)]
  const getPeriod = (from, count) => {
    const a = ds.slice(from, from + count)
    const spend = sum(a, (x) => x.spend)
    return {
      orders: sum(a, (x) => x.orders),
      sales: sum(a, (x) => x.sales),
      spend,
      avg: round(spend / sum(a, (x) => x.labels)),
    }
  }
  const period = getPeriod(0, range),
    before = getPeriod(range, range)
  const comparison = range === 1 ? 'vs yesterday' : 'vs prior ' + range + ' days'
  return (
    <section className="store-pulse" aria-label="Store performance">
      <div className="kpis">
        {[
          ['sales', 'Gross sales', (v) => money(v, 0), false],
          ['orders', 'Total orders', num, false],
          ['spend', 'Shipping spend', (v) => money(v), true],
          ['avg', 'Avg. label cost', (v) => money(v), true],
        ].map(([key, label, fmt, low]) => {
          const good = period[key] > before[key] !== low
          const series = ds
            .slice(0, range === 1 ? 10 : range)
            .map((d) => d[key])
            .reverse()
          return (
            <div className="kpi" key={key}>
              <div className="metric-name">{label}</div>
              <div className="metric-figure">
                <div className="kpi-value">{fmt(period[key])}</div>
                <Spark series={series} positive={good} />
              </div>
              <div className="kpi-sub">
                <Diff current={period[key]} previous={before[key]} lowerGood={low} />
                <span>{comparison}</span>
              </div>
            </div>
          )
        })}
      </div>
      <div className="pulse-actions">
        <button className="pulse-review" onClick={() => go('growth', { tab: 'scout' })}>
          <span aria-hidden="true">
            {prospects.map((p) => (
              <img key={p.code} src={'./studio/' + p.code + '.webp'} alt="" />
            ))}
          </span>
          {drafts
            ? 'Review ' + drafts + ' creator ' + (drafts === 1 ? 'draft' : 'drafts')
            : 'View approved drafts'}
          <I as={IconArrowRight} size={18} />
        </button>
        <button className="pulse-demo" aria-label="Play store demo" onClick={() => playDemo()}>
          <I as={IconPlayerPlayFilled} size={15} /> <span>Play demo</span> {clockText(duration)}
        </button>
      </div>
    </section>
  )
}

export function SpendPlot({ defaultDays = 14 }) {
  const { orders, go, open } = useShop()
  const [days, setDays] = useState(defaultDays)
  const [pt, setPt] = useState(null)
  const [cmp, setCmp] = useState(true)
  const dom = useRef(null)
  const [width, setWidth] = useState(620)
  useEffect(() => {
    const obs = new ResizeObserver(([rect]) => {
      setWidth(Math.max(200, Math.floor(rect.contentRect.width)))
    })
    obs.observe(dom.current)
    return () => obs.disconnect()
  }, [])
  const all = [stats(orders), ...history.slice(1)]
  const data = all.slice(0, days).reverse(),
    prev = all.slice(days, 2 * days).reverse()
  const seq = (cmp ? data.concat(prev) : data).map((d) => d.spend)
  const ceiling = Math.ceil((Math.max(...seq) + 20) / 200) * 200
  const floor = Math.max(0, Math.floor((Math.min(...seq) - 30) / 200) * 200)
  const step = (ceiling - floor) / 4
  const range = Array.from({ length: 5 }, (_, i) => ceiling - i * step)
  const margin = width < 410 ? 48 : 54,
    end = width - 18,
    h = 205
  const y = (d) => h - 25 - ((d - floor) / (ceiling - floor)) * (h - 44)
  const x = (i) => margin + ((end - margin) * i) / (days - 1)
  const plot = line()
    .curve(curveMonotoneX)
    .x((_, i) => x(i))
    .y((d) => y(d.spend))
  const fill = area()
    .curve(curveMonotoneX)
    .x((_, i) => x(i))
    .y0(h - 25)
    .y1((d) => y(d.spend))
  const marker = pt == null ? days - 1 : Math.max(0, Math.min(days - 1, pt))
  const dot = data[marker],
    offset = marker - days + 1
  const nTicks = Math.min(days, width < 390 ? 4 : width < 530 ? 5 : 7)
  const ticks = Array.from({ length: nTicks }, (_, i) =>
    Math.round(((days - 1) * i) / (nTicks - 1)),
  )
  const markerX = x(marker),
    markerY = y(dot.spend)
  function point(e) {
    const actual = e.clientX - dom.current.getBoundingClientRect().left
    return Math.min(
      days - 1,
      Math.max(0, Math.round(((actual - margin) / (end - margin)) * (days - 1))),
    )
  }
  function choose(n) {
    go('orders', { day: days - 1 - n, filter: 'Labels' })
  }
  return (
    <section className="card panel chart-panel">
      <PanelTitle
        action={
          <Pop
            label="Chart period"
            ariaLabel={'Chart period, last ' + days + ' days'}
            className="small-pop"
            trigger={
              <>
                Last {days} days <I as={IconChevronDown} size={15} />
              </>
            }
          >
            {[7, 14, 30].map((n) => (
              <Option
                key={n}
                active={days === n}
                onClick={() => {
                  setDays(n)
                  setPt(null)
                }}
              >
                Last {n} days
              </Option>
            ))}
          </Pop>
        }
      >
        Daily shipping spend
      </PanelTitle>
      <div className="plot-key">
        <span>
          <i />
          Label spend
        </span>
        <button aria-pressed={cmp} onClick={() => setCmp(!cmp)}>
          <i />
          Previous {days} days
        </button>
        <button
          className="icon-button"
          aria-label="How shipping spend is calculated"
          onClick={() => open('spend')}
        >
          <I as={IconInfoCircle} size={16} />
        </button>
      </div>
      <div
        className="graph"
        ref={dom}
        tabIndex={0}
        role="slider"
        aria-label="Daily label spend, arrow keys to explore, Enter to view orders"
        aria-valuenow={marker + 1}
        aria-valuemin="1"
        aria-valuemax={days}
        aria-valuetext={dateLabel(offset) + ', ' + money(dot.spend)}
        onPointerMove={(e) => {
          if (e.pointerType !== 'touch') setPt(point(e))
        }}
        onPointerLeave={(e) => {
          if (e.pointerType !== 'touch') setPt(null)
        }}
        onClick={(e) => {
          const p = point(e)
          if (window.matchMedia('(pointer:coarse)').matches && p !== pt) {
            setPt(p)
            return
          }
          choose(p)
        }}
        onBlur={() => setPt(null)}
        onKeyDown={(e) => {
          if (['Home', 'End', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.key)) {
            e.preventDefault()
            if (e.key === 'Enter') choose(marker)
            else
              setPt(
                e.key === 'End'
                  ? days - 1
                  : e.key === 'Home'
                    ? 0
                    : Math.max(0, Math.min(days - 1, marker + (e.key === 'ArrowRight' ? 1 : -1))),
              )
          }
        }}
      >
        <svg
          aria-hidden="true"
          viewBox={'0 0 ' + width + ' ' + h}
          width={width}
          height={h}
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="spend-tone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2CA0AB" stopOpacity=".23" />
              <stop offset="100%" stopColor="#2CA0AB" stopOpacity=".018" />
            </linearGradient>
          </defs>
          {range.map((v) => (
            <g key={v}>
              <text x={margin - 12} y={y(v) + 4} textAnchor="end">
                {money(v, 0)}
              </text>
              <line
                x1={margin}
                x2={end}
                y1={y(v)}
                y2={y(v)}
                stroke="#e6e7e3"
                strokeDasharray="3,3"
              />
            </g>
          ))}
          {ticks.map((i) => (
            <text key={i} x={x(i)} y={h - 2} textAnchor="middle">
              {dateLabel(i - days + 1)}
            </text>
          ))}
          {cmp && (
            <path
              d={plot(prev)}
              fill="none"
              stroke="#b1b7b4"
              strokeWidth={1.65}
              strokeDasharray="4,5"
              strokeLinecap="round"
            />
          )}
          <path d={fill(data)} fill="url(#spend-tone)" />
          <path
            d={plot(data)}
            fill="none"
            stroke="#22808C"
            strokeWidth={2.6}
            strokeLinecap="round"
          />
          <line
            x1={markerX}
            x2={markerX}
            y1={markerY + 4}
            y2={h - 25}
            stroke="#22808C"
            strokeOpacity=".55"
            strokeDasharray="3,3"
          />
          <circle cx={markerX} cy={markerY} r="7" fill="#22808C" opacity=".13" />
          <circle cx={markerX} cy={markerY} r="4.6" fill="#22808C" stroke="#fff" strokeWidth={2} />
        </svg>
        {pt === null ? (
          <div
            className="spot-value"
            style={{ top: 'calc(' + (markerY / h) * 100 + '% - 36px)', right: 4 }}
          >
            {money(dot.spend)}
          </div>
        ) : (
          <div
            className="plot-tip"
            style={{
              top:
                'calc(' +
                (markerY / h) * 100 +
                '% ' +
                (markerY < 99 ? '+ 14px' : cmp ? '- 93px' : '- 74px') +
                ')',
              left: Math.min(Math.max(0, markerX - 82), width - 169),
            }}
          >
            <b>{dateLabel(offset, { weekday: 'short' })}</b>
            <div>
              Labels <strong>{money(dot.spend)}</strong>
            </div>
            {cmp && (
              <div>
                {dateLabel(offset - days)} <span>{money(prev[marker].spend)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
export function SpendExplanation() {
  const { orders, go } = useShop()
  const d = stats(orders)
  return (
    <div className="modal-body">
      <p className="lead">
        Today’s {num(d.labels)} merchant labels cost {money(d.spend)}.
      </p>
      <p className="muted">
        Each point includes only confirmed merchant labels. The dashed line compares the same
        position in the previous period. Hover or use the arrow keys, then select a day to inspect
        its orders.
      </p>
      <div className="ledger">
        {['Amazon', 'Walmart', 'TikTok'].map((c) => {
          const local = orders.filter((o) => o.channel === c && !o.fba && o.stage !== 'On hold')
          return (
            <div key={c} className="list-line">
              <span>
                {c === 'TikTok' ? 'TikTok Shop' : c} · {local.length} labels
              </span>
              <span>{money(sum(local, (o) => o.cost))}</span>
            </div>
          )
        })}
        <div className="list-line strong">
          <span>Spend per label</span>
          <span>{money(d.avg)}</span>
        </div>
      </div>
      <p className="muted">
        {d.fba} FBA orders are included in sales but excluded from label spend.{' '}
        {d.holds > 0 ? 'The ' + money(d.holds) + ' held quote is not a purchase. ' : ''}Supplies,
        marketplace fees, vehicle costs and ad spend are separate.
      </p>
      <button className="btn primary" onClick={() => go('orders', { filter: 'Labels' })}>
        View confirmed labels
      </button>
    </div>
  )
}
function DispatchPreview() {
  const { plan, go, s } = useShop()
  return (
    <section className="card panel dispatch-prev">
      <PanelTitle action={<Action onClick={() => go('dispatch')}>View plan</Action>}>
        Today’s dispatch
      </PanelTitle>
      <p className="vehicle-name">2023 Hyundai Palisade</p>
      <button
        className="vehicle-preview"
        onClick={() => go('dispatch')}
        aria-label="Open Palisade load plan"
      >
        <img
          src={imagePath('dispatch.webp')}
          alt="White SUV with its hatch open and cartons ready for loading"
        />
      </button>
      <div className="van-stats">
        <div>
          <strong>{plan.count - plan.unplaced.length}</strong>
          <span>Packages</span>
        </div>
        <div>
          <strong>{plan.trips.length}</strong>
          <span>Trips</span>
        </div>
        <div>
          <strong>{plan.trips[0] ? clock(plan.trips[0].depart) : 'None'}</strong>
          <span>First departure</span>
        </div>
      </div>
      {plan.unplaced.length > 0 ? (
        <button className="preview-cta warning" onClick={() => go('dispatch')}>
          {plan.unplaced.length} do not fit this setup <Next />
        </button>
      ) : (
        <button className="preview-cta" onClick={() => go('dispatch', { tab: 'calendar' })}>
          <I as={IconCalendarTime} />
          {s.cal ? 'Team calendar' : 'Preview calendar'}
          <span>{plan.end - plan.start} min</span>
          <Next />
        </button>
      )}
    </section>
  )
}
export default function Overview() {
  const { orders, pending, go, range } = useShop()
  return (
    <>
      <Summary />
      <div className="overview-grid">
        <SpendPlot key={range} defaultDays={range === 1 ? 14 : range} />
        <section className="card panel review-panel">
          <PanelTitle action={<Action onClick={() => go('approvals')}>View all</Action>}>
            Needs approval{' '}
            <span className={'count ' + (pending.length ? 'attention' : '')}>{pending.length}</span>
          </PanelTitle>
          <ReviewList compact />
        </section>
        <section className="card recent-panel">
          <div className="recent-head">
            <PanelTitle action={<Action onClick={() => go('orders')}>View all orders</Action>}>
              Recent orders
            </PanelTitle>
          </div>
          <OrderTable data={orders.slice(0, 5)} compact />
        </section>
        <DispatchPreview />
      </div>
    </>
  )
}
