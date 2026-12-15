import React, { useEffect, useId, useState } from 'react'
import { IconBookmark, IconCheck, IconCopy, IconChevronRight } from '@tabler/icons-react'
import { useShop, ListLine, Tag, Next, Once, imagePath } from './core.jsx'
import {
  videoStats as videos,
  campaigns,
  adDays as daily,
  dateLabel,
  money as amount,
} from './model.js'
import './growth.css'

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
  const { s, open } = useShop()
  const video = videos[id]
  const ad = adDay != null ? daily.find((d) => d.day === adDay).rows[id] : null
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

function Affiliates({ incentive, onReview }) {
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
          <img
            src="./images/camp0.webp"
            width="104"
            height="184"
            alt="Maya with the Trail Cooler"
          />
          <div className="grow-profile">
            <span className="grow-small">Top affiliate by GMV · Dec 9–15</span>
            <h2>{leader.name}</h2>
            <p className="grow-secondary">
              {leader.handle} · {leader.product}
            </p>
          </div>
          <Metrics
            items={[
              ['Video GMV', money(leader.gmv)],
              ['Orders', leader.orders],
              ['Conversion', percent(leader.conversion)],
            ]}
          />
        </div>
        <div className="grow-decision">
          <h2>{decision}</h2>
          <p>
            {approved ? (
              <>
                Maya’s demo rate goes from <strong>10% to 13%</strong> for 7 days.
              </>
            ) : incentive === 'declined' ? (
              <>
                Maya stays at <strong>10%</strong>. You declined the 7-day increase to 13%.
              </>
            ) : (
              <>
                Raise Maya’s commission from <strong>10% to 13%</strong> for 7 days.
              </>
            )}
          </p>
          <p className="grow-secondary">
            Her video beat both 7-day targets: 40 orders and 6% conversion.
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

function Ads() {
  const [selected, setSelected] = useState(today)
  const { day, stats, rows } = selected
  const peak = Math.max(...daily.map((item) => item.stats.adSpend))
  return (
    <>
      <section className="card grow-ads">
        <header className="grow-header">
          <h2>Daily ad spend</h2>
          <span className="grow-secondary">Dec 9–15 · Select a day</span>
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
            {selected === today ? 'Today · ' : ''}Dec {day}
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

const prospects = [
  {
    code: 'nora',
    name: 'Nora Ellis',
    handle: '@norapackslight',
    audience: '42.8K',
    product: 0,
    match: 'Like Maya Brooks',
    source: 'lookalike',
    reason:
      'Her trail lunch videos use Maya’s pack-and-reveal format. Viewers ask how she keeps food cold on day hikes.',
    pitch:
      'I loved seeing how you packed wraps for the ridge walk. Would you try our Trail Cooler on your next hike and show what’s still cold at lunch?',
  },
  {
    code: 'ben',
    name: 'Ben Cruz',
    handle: '@bensbackroads',
    audience: '68.3K',
    product: 1,
    match: 'Competitor · Pine & Pass',
    source: 'competitor',
    reason:
      'Ben compared two Pine & Pass sleeping bags in his hatchback. His audience wants a less bulky option for short trips.',
    pitch:
      'Your hatchback sleeping bag test made the trunk space tradeoff easy to see. Would you be open to testing how our Camp Quilt packs for an overnight trip?',
  },
  {
    code: 'ivy',
    name: 'Ivy Foster',
    handle: '@ivytrailkitchen',
    audience: '25.6K',
    product: 2,
    match: 'Like Lina Chen',
    source: 'lookalike',
    reason:
      'Ivy films one-pot meals at camp. Like Lina, she shows the full setup and cleanup in under a minute.',
    pitch:
      'The cleanup shot in your one-pot ramen video was my favorite part. Would you make your next backcountry recipe with our Camp Cook Set?',
  },
  {
    code: 'omar',
    name: 'Omar Silva',
    handle: '@omarcampsout',
    audience: '36.1K',
    product: 3,
    match: 'Competitor · Timber Vale',
    source: 'competitor',
    reason:
      'Omar tested Timber Vale lights at dusk. Viewers asked for a side-by-side look at tent lighting after dark.',
    pitch:
      'Your dusk lighting test had people asking about reading in a tent. Would you include our Trail Lantern in an after-dark comparison?',
  },
]

function Draft({ person, value, onChange, toast }) {
  const inputId = useId()
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      toast('Draft copied. Nothing was sent.')
    } catch {
      document.getElementById(inputId)?.select()
      toast('Select and copy the draft manually.')
    }
  }
  return (
    <div className="grow-draft">
      <label htmlFor={inputId}>Outreach to {person.handle} · Unsent</label>
      <textarea id={inputId} rows={4} value={value} onChange={(e) => onChange(e.target.value)} />
      <div className="grow-header">
        <span className="grow-small">Edits stay in this demo.</span>
        <button className="btn primary" onClick={copy} disabled={!value.trim()}>
          <IconCopy {...icon} /> Copy draft
        </button>
      </div>
    </div>
  )
}

function Scout({ saved, onSave, toast }) {
  const [source, setSource] = useState('all')
  const [open, setOpen] = useState(null)
  const { shortlist = [], drafts = {} } = saved
  const shown = prospects.filter(
    (p) =>
      source === 'all' ||
      (source === 'shortlist' ? shortlist.includes(p.code) : source === p.source),
  )
  function toggle(p) {
    const remove = shortlist.includes(p.code)
    const next = remove ? shortlist.filter((code) => code !== p.code) : [...shortlist, p.code]
    onSave({ ...saved, shortlist: next })
    toast(p.name + (remove ? ' removed from shortlist.' : ' added to shortlist.'))
  }
  return (
    <section className="card grow-scout">
      <header className="grow-header">
        <div>
          <h2>Creator matches</h2>
          <p className="grow-secondary">
            Fictional profiles based on affiliate formats and competitor mentions.
          </p>
        </div>
        <select
          value={source}
          aria-label="Filter creator matches"
          onChange={(e) => {
            setSource(e.target.value)
            setOpen(null)
          }}
        >
          <option value="all">All matches ({prospects.length})</option>
          <option value="lookalike">Lookalikes</option>
          <option value="competitor">Competitor mentions</option>
          <option value="shortlist">Shortlist ({shortlist.length})</option>
        </select>
      </header>
      {shown.map((p) => {
        const added = shortlist.includes(p.code)
        const expanded = open === p.code
        const text =
          drafts[p.code] ??
          'Hi ' +
            p.name.split(' ')[0] +
            ', I’m with Ridgeline Supply. ' +
            p.pitch +
            ' If you’re interested, could you share your rates and availability?'
        return (
          <article key={p.code} className="grow-match">
            <div className="grow-person">
              <h3>{p.name}</h3>
              <p className="grow-secondary">{p.handle}</p>
              <p className="grow-small">{p.audience} followers</p>
            </div>
            <div className="grow-reason">
              <strong>{p.match}</strong>
              <p className="grow-secondary">{p.reason}</p>
            </div>
            <div className="grow-product">
              <img src={'./images/gear' + p.product + '.webp'} width="44" height="44" alt="" />
              <span>{videos[p.product].product}</span>
            </div>
            <div className="grow-actions">
              <button
                className="btn"
                aria-label={
                  (added ? 'Remove ' : 'Add ') +
                  p.name +
                  (added ? ' from shortlist' : ' to shortlist')
                }
                onClick={() => toggle(p)}
              >
                {added ? <IconCheck {...icon} /> : <IconBookmark {...icon} />}{' '}
                {added ? 'Remove' : 'Shortlist'}
              </button>
              <button
                className="btn ghost"
                aria-label={(expanded ? 'Close draft for ' : 'View draft for ') + p.name}
                aria-expanded={expanded}
                onClick={() => setOpen(expanded ? null : p.code)}
              >
                {expanded ? 'Close draft' : 'View draft'}
              </button>
            </div>
            {expanded && (
              <Draft
                person={p}
                value={text}
                toast={toast}
                onChange={(value) => onSave({ ...saved, drafts: { ...drafts, [p.code]: value } })}
              />
            )}
          </article>
        )
      })}
      {!shown.length && (
        <div className="grow-empty">
          <h3>Your shortlist is empty</h3>
          <p className="grow-secondary">Shortlist a creator to compare them here.</p>
          <button className="btn" onClick={() => setSource('all')}>
            Browse matches
          </button>
        </div>
      )}
    </section>
  )
}

const tabs = [
  ['affiliates', 'Affiliate videos'],
  ['ads', 'TikTok Ads'],
  ['scout', 'Creator Scout'],
]
export default function Growth({
  incentive,
  onReview,
  saved = {},
  onSave,
  toast,
  startTab = 'affiliates',
}) {
  const [tab, setTab] = useState(startTab)
  const prefix = useId()
  useEffect(() => {
    setTab(startTab)
  }, [startTab])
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
    setTab(key)
    document.getElementById(prefix + key)?.focus()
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
        {tab === 'affiliates' && <Affiliates incentive={incentive} onReview={onReview} />}
        {tab === 'ads' && <Ads />}
        {tab === 'scout' && <Scout saved={saved} onSave={onSave} toast={toast} />}
      </div>
    </div>
  )
}
