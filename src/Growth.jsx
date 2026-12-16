import React, { useId, useState } from 'react'
import { IconArrowRight, IconChevronRight, IconUsers } from '@tabler/icons-react'
import { useShop, ListLine, Tag, Next, Once, imagePath } from './core.jsx'
import {
  videoStats as videos,
  campaigns,
  adDays as daily,
  dateLabel,
  money as amount,
} from './model.js'
import './growth.css'
import CreatorDesk from './CreatorDesk.jsx'
import { AudienceTest } from './creator/AudienceTest.jsx'
import { GmvMax } from './creator/GmvMax.jsx'
import { gmvReview } from './creator/gmv.js'

const today = daily.at(-1)
export const growthStats = today.stats

const number = (n) => n.toLocaleString('en-US')
const money = (n) => '$' + number(n)
const percent = (n) => (100 * n).toFixed(1) + '%'
const multiple = (n) => n.toFixed(2) + '×'
const icon = { size: 17, stroke: 1.75, 'aria-hidden': true }

function Metrics({ items }) {
  return (
    <dl className="grow-metrics">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

// Shared comparison layout. Every value retains its label on narrow screens.
function Comparison({ title, headings, rows, note, control, adDay }) {
  const { open } = useShop()
  return (
    <section className="card grow-report">
      <header className="grow-header">
        <h2>{title}</h2>
        {control}
      </header>
      <table aria-label={title}>
        <thead>
          <tr>
            {headings.map((label) => (
              <th key={label} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, heading, detail, cells }) => (
            <tr key={id} onClick={() => open('video', id, adDay)}>
              <th scope="row">
                <button className="grow-identity" aria-label={'Inspect ' + heading}>
                  <img src={'./images/camp' + id + '.webp'} width="40" height="60" alt="" />
                  <div>
                    <strong>{heading}</strong>
                    <span>{detail}</span>
                  </div>
                  <IconChevronRight {...icon} />
                </button>
              </th>
              {cells.map((value, i) => (
                <td key={headings[i + 1]}>
                  <span aria-hidden="true">{headings[i + 1]}</span>
                  {value}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="grow-note">{note}</p>
    </section>
  )
}

export function VideoReport({ id, adDay }) {
  const { s, open, mode } = useShop()
  const ad = adDay != null ? daily.find((d) => d.day === adDay).rows[id] : null
  const video = ad ? videos[id] : gmvReview().rows.find((row) => row.id === id)
  const receipts = ad ? ad.receipts : video.receipts
  const needs = []
  if (video.orders < 40) needs.push(40 - video.orders + ' more orders')
  if (video.conversion < 0.06) needs.push('a conversion rate of at least 6%')
  return (
    <>
      <div className="modal-body stack">
        <div className="clip-heading">
          <img width="86" height="143" alt="" src={imagePath('camp' + id + '.webp')} />
          <div>
            <span className="muted detail">
              {mode === 'launch' && 'Historical sample · '}
              {ad ? 'TikTok Ads · Dec ' + adDay : 'TikTok Shop · Dec 9–15'}
            </span>
            <h3 className="lead">{ad ? campaigns[id] : video.title}</h3>
            <p>
              {video.name} · {video.handle}
            </p>
            <p className="muted">{video.product}</p>
          </div>
        </div>
        <p>{video.format}</p>
        <div className="ledger">
          <ListLine label={ad ? 'Campaign spend' : 'Views'}>
            {ad ? amount(ad.spend) : number(video.views)}
          </ListLine>
          {!ad && (
            <ListLine label="Watched at least 6 seconds">
              {number(video.viewsAtSix)} ({Math.round(video.hold * 100)}%)
            </ListLine>
          )}
          <ListLine label={ad ? 'Ad clicks' : 'Product clicks'}>
            {number((ad || video).clicks)}
          </ListLine>
          <ListLine label="Attributed orders">{receipts.length}</ListLine>
          <ListLine label={ad ? 'Sales after discounts' : 'Gross merchandise value'}>
            {amount(ad ? ad.sales : video.gmv)}
          </ListLine>
          <ListLine label={ad ? 'Return on ad spend' : 'Click-to-order conversion'} em>
            {ad ? multiple(ad.sales / ad.spend) : percent(video.conversion)}
          </ListLine>
        </div>
        {!ad && (
          <div className="clip-gate">
            <Tag dot={false} type={video.qualifies ? 'good' : 'neutral'}>
              {video.qualifies ? 'Eligible for an incentive' : 'Below the incentive threshold'}
            </Tag>
            <p>
              {video.qualifies
                ? 'This video cleared both targets: 40 orders and 6% conversion in seven days.'
                : 'To qualify in seven days, this video needs ' + needs.join(' and ') + '.'}
            </p>
          </div>
        )}
        <Once
          title={
            'View ' +
            receipts.length +
            ' attributed ' +
            (receipts.length === 1 ? 'order' : 'orders')
          }
        >
          {receipts.map((o) => (
            <button key={o.id} className="clip-order" onClick={() => open('order', o.id)}>
              <span className="mono">#{o.id}</span>
              <span>{dateLabel(-o.day)}</span>
              <span>{amount(o.sales - (ad ? o.discount : 0))}</span>
              <Next />
            </button>
          ))}
        </Once>
        <p className="footnote">
          Sample creative and attribution. One order can credit both a creator and an ad, but
          appears only once in gross store sales.
        </p>
      </div>
      <div className="modal-actions">
        {ad ? (
          <button className="btn full" onClick={() => open('video', id)}>
            View affiliate performance <Next />
          </button>
        ) : video.qualifies ? (
          <button className="btn primary full" onClick={() => open('review', 'incentive')}>
            {s.incentive ? 'View decision' : 'Review incentive'} <Next />
          </button>
        ) : (
          <button className="btn full" onClick={() => open('video', 0)}>
            Compare with Maya Brooks <Next />
          </button>
        )}
      </div>
    </>
  )
}

function Affiliates({ incentive, onReview, scout, gmv }) {
  const { open } = useShop()
  const [sort, setSort] = useState('gmv')
  const leader = videos.reduce((best, item) => (item.gmv > best.gmv ? item : best))
  const approved = incentive === 'approved'
  const decision = approved
    ? 'Commission approved'
    : incentive === 'declined'
      ? 'Incentive declined'
      : 'Commission recommendation'
  return (
    <>
      <section className="card grow-feature">
        <div className="grow-lead">
          <button
            className="grow-picture"
            onClick={() => open('video', leader.id)}
            aria-label="Inspect Maya’s video and attributed orders"
          >
            <img
              src="./images/camp0.webp"
              width="104"
              height="184"
              alt="Maya with the Trail Cooler"
            />
          </button>
          <div className="grow-profile">
            <span className="grow-small">Top affiliate by GMV · Dec 9–15</span>
            <h2>{leader.name}</h2>
            <p className="grow-secondary">
              {leader.handle} · {leader.product}
            </p>
            <button className="grow-gmv-link" onClick={gmv}>
              Review in GMV Max <IconArrowRight {...icon} />
            </button>
          </div>
          <Metrics
            items={[
              ['Orders', leader.orders],
              ['Video GMV', money(leader.gmv)],
              ['Conversion', percent(leader.conversion)],
            ]}
          />
          <button className="btn grow-scout-link" onClick={scout}>
            <IconUsers {...icon} />
            Find creators like Maya <IconArrowRight {...icon} />
          </button>
        </div>
        <div className="grow-decision">
          <h2>{decision}</h2>
          <p className="grow-rate">
            <span>10%</span>
            {incentive !== 'declined' && (
              <>
                <span className="sr-only">to </span>
                <IconArrowRight size={24} stroke={1.6} aria-hidden="true" />
                <strong>13%</strong>
              </>
            )}
            <span>{incentive === 'declined' ? 'Rate unchanged' : 'for 7 days'}</span>
          </p>
          <p className="grow-secondary">
            {incentive === 'declined'
              ? 'You declined the proposed increase to 13% for 7 days.'
              : 'Maya beat both 7-day targets: 40 orders and 6% conversion.'}
          </p>
          <button className={incentive ? 'btn' : 'btn primary'} onClick={() => onReview()}>
            {incentive ? 'Change decision' : 'Review incentive'}
          </button>
        </div>
      </section>
      <Comparison
        title="Video performance"
        control={
          <select
            aria-label="Sort videos from highest to lowest"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="gmv">Highest GMV</option>
            <option value="orders">Most orders</option>
            <option value="conversion">Best conversion</option>
            <option value="clicks">Most clicks</option>
            <option value="views">Most views</option>
          </select>
        }
        headings={['Video', 'Views', 'Product clicks', 'Orders', 'Conversion', 'GMV']}
        rows={[...videos]
          .sort((a, b) => b[sort] - a[sort])
          .map((v) => ({
            id: v.id,
            heading: v.title,
            detail: v.name + ' · ' + v.product,
            cells: [
              number(v.views),
              number(v.clicks),
              v.orders,
              percent(v.conversion),
              money(v.gmv),
            ],
          }))}
        note="Dec 9–15 · Conversion is attributed orders divided by product clicks. GMV is gross merchandise value before returns."
      />
    </>
  )
}

function Ads({ audience }) {
  const { mode } = useShop()
  const [selected, setSelected] = useState(today)
  const { day, stats, rows } = selected
  const peak = Math.max(...daily.map((item) => item.stats.adSpend))
  return (
    <>
      <section className="card grow-ads">
        <header className="grow-header">
          <h2>Daily ad spend</h2>
          <button className="btn" onClick={audience}>
            Test two audiences <IconArrowRight {...icon} />
          </button>
        </header>
        <div className="grow-days" role="group" aria-label="Choose a day to view campaign results">
          {daily.map((item) => (
            <button
              key={item.day}
              aria-pressed={item === selected}
              aria-label={'Dec ' + item.day + ', ' + money(item.stats.adSpend) + ' spent'}
              onClick={() => setSelected(item)}
            >
              <span>{money(item.stats.adSpend)}</span>
              <span
                className="grow-bar"
                style={{ height: (item.stats.adSpend / peak) * 84 + 'px' }}
              />
              <span>
                <span className="grow-month">Dec </span>
                {item.day}
              </span>
            </button>
          ))}
        </div>
        <div className="grow-results" aria-live="polite" aria-atomic="true">
          <h3>
            {selected === today && mode !== 'launch' ? 'Today · ' : ''}Dec {day}
          </h3>
          <Metrics
            items={[
              ['Ad spend', money(stats.adSpend)],
              ['ROAS', multiple(stats.roas)],
              ['Attributed orders', stats.attributedOrders],
              ['Attributed sales', money(stats.attributedSales)],
            ]}
          />
        </div>
      </section>
      <Comparison
        title="Campaigns and creative"
        adDay={day}
        control={<span className="grow-secondary">Dec {day}</span>}
        headings={['Campaign / creative', 'Spend', 'Clicks', 'Orders', 'Sales', 'ROAS']}
        rows={rows.map((row) => ({
          id: row.id,
          heading: campaigns[row.id] + ' · ' + videos[row.id].product,
          detail: videos[row.id].title,
          cells: [
            money(row.spend),
            number(row.clicks),
            row.orders,
            money(row.sales),
            multiple(row.sales / row.spend),
          ],
        }))}
        note="ROAS is attributed sales after discounts divided by spend. Orders count within 7 days of an ad click and may also appear in affiliate results."
      />
    </>
  )
}

const tabs = [
  ['affiliates', 'Affiliate videos'],
  ['ads', 'TikTok Ads'],
  ['gmv', 'GMV Max'],
  ['scout', 'Creator Scout'],
  ['audience', 'Audience test'],
]
export default function Growth({
  incentive,
  onReview,
  saved = {},
  onSave,
  toast,
  tab = 'affiliates',
  setTab,
}) {
  const prefix = useId()
  const { mode } = useShop()
  function visit(key) {
    setTab(key)
    document.getElementById(prefix + key)?.focus()
  }
  function navigate(e, position) {
    const next = {
      ArrowLeft: position - 1,
      ArrowRight: position + 1,
      Home: 0,
      End: tabs.length - 1,
    }[e.key]
    if (next === undefined) return
    e.preventDefault()
    const [key] = tabs[(next + tabs.length) % tabs.length]
    visit(key)
  }
  return (
    <div className="grow-root">
      <div role="tablist" className="grow-tabs" aria-label="TikTok growth reports">
        {tabs.map(([key, label], i) => (
          <button
            key={key}
            id={prefix + key}
            role="tab"
            aria-selected={tab === key}
            aria-controls={prefix + 'panel'}
            tabIndex={tab === key ? 0 : -1}
            onClick={() => setTab(key)}
            onKeyDown={(e) => navigate(e, i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="grow-panel"
        id={prefix + 'panel'}
        role="tabpanel"
        aria-labelledby={prefix + tab}
      >
        {mode === 'launch' && tab !== 'audience' && (
          <p className="grow-historical">
            Historical marketing sample · Dec 9–15, 2026. These receipts are separate from Launch
            day orders.
          </p>
        )}
        {tab === 'affiliates' && (
          <Affiliates
            incentive={incentive}
            onReview={onReview}
            scout={() => visit('scout')}
            gmv={() => visit('gmv')}
          />
        )}
        {tab === 'ads' && <Ads audience={() => visit('audience')} />}
        {tab === 'gmv' && (
          <GmvMax
            value={saved.gmv}
            onChange={(gmv) => onSave({ ...saved, gmv })}
            scout={() => visit('scout')}
          />
        )}
        {tab === 'scout' && (
          <CreatorDesk
            saved={saved}
            onSave={onSave}
            toast={toast}
            audience={() => visit('audience')}
          />
        )}
        {tab === 'audience' && (
          <AudienceTest
            isSample
            defaults={{ budget: '500', creative: videos[0].title }}
            value={saved.audience}
            onChange={(audience) => onSave({ ...saved, audience })}
          />
        )}
      </div>
    </div>
  )
}
