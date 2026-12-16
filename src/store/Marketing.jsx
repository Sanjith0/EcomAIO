import React, { useMemo, useState } from 'react'
import { IconArrowRight } from '@tabler/icons-react'
import { I, Modal, Next, Segs, useShop } from '../core.jsx'
import { money, num, units } from '../model.js'
import { AudienceTest } from '../creator/AudienceTest.jsx'
import { activity } from './ledger.js'
import { sources } from './sources.js'

const show = (n, amount = false) => (n == null ? '—' : amount ? money(n) : num(n))
const idFor = (name) => 'creator:' + name.toLowerCase().replace(/^@/, '')
const pct = (v) => v !== '' && /^\d{1,3}(?:\.\d{1,2})?$/.test(v) && Number(v) <= 100

function Creator({ person, dismiss }) {
  const { shop, editShop } = useShop()
  const key = idFor(person.name)
  const saved = shop.drafts[key] ?? {}
  const { pitch = '', from = '', to = '', reviewed = false } = saved
  const proposal = pct(from) && pct(to)
  const ready = (pitch.trim() || proposal) && ((!from && !to) || proposal)
  function update(fields) {
    editShop({
      drafts: {
        ...shop.drafts,
        [key]: { ...saved, name: person.name, reviewed: false, ...fields },
      },
    })
  }
  const rows = shop.feeds.affiliates?.rows?.filter((r) => r.creator === person.name) ?? []
  const delta =
    proposal && person.sales != null ? (person.sales * (Number(to) - Number(from))) / 100 : null
  return (
    <Modal title={person.name} onClose={dismiss}>
      <div className="modal-body ms-modal">
        {rows.length > 0 && (
          <section className="ms-review">
            <h3>{show(person.sales, true)} commissionable sales</h3>
            <p>
              {units(person.videos.size, 'video')} · {num(person.orders)} order credits ·{' '}
              {show(person.commission, true)} reported commission
            </p>
            <p>
              {show(person.views)} views · {show(person.clicks)} clicks
              {person.clicks > 0
                ? ' · ' +
                  ((100 * person.orders) / person.clicks).toFixed(1) +
                  ' order credits per 100 clicks'
                : ''}
            </p>
            <details className="once">
              <summary>
                View video performance <Next />
              </summary>
              <div className="details-body">
                {rows.slice(0, 50).map((r) => (
                  <div className="ms-row" key={JSON.stringify([r.date, r.video])}>
                    <span>
                      {r.video}
                      <small>
                        {r.date} · {num(r.orders)} credits
                      </small>
                    </span>
                    <span>{money(r.sales)}</span>
                  </div>
                ))}
                {rows.length > 50 && <p>Showing the first 50 rows.</p>}
              </div>
            </details>
            <h3>Commission proposal</h3>
            <label>
              Current rate (%)
              <input
                type="number"
                min="0"
                max="100"
                value={from}
                onChange={(e) => update({ from: e.target.value })}
              />
            </label>
            <label>
              Proposed rate (%)
              <input
                type="number"
                min="0"
                max="100"
                value={to}
                onChange={(e) => update({ to: e.target.value })}
              />
            </label>
            {(from || to) && (
              <p>
                {delta != null
                  ? 'Change at the same sales volume: ' +
                    money(delta) +
                    '. No commission has changed.'
                  : 'Enter both rates between 0 and 100.'}
              </p>
            )}
          </section>
        )}
        <section className="ms-review">
          <h3>Outreach draft</h3>
          {saved.evidence && <p>{saved.evidence}</p>}
          <label>
            Message
            <textarea
              maxLength={1600}
              value={pitch}
              onChange={(e) => update({ pitch: e.target.value })}
              placeholder="What would you like to collaborate on?"
            />
          </label>
          <p>Editing reopens the review. Nothing is sent, paid or published.</p>
          <button
            className="btn primary"
            disabled={!ready}
            onClick={() => update({ reviewed: !reviewed })}
          >
            {reviewed ? 'Reopen draft' : 'Mark draft reviewed'}
          </button>
          {reviewed && (
            <p className="ms-note" role="status">
              Reviewed in this tab only.
            </p>
          )}
        </section>
      </div>
    </Modal>
  )
}
function Scout({ people, open }) {
  const { shop, editShop } = useShop()
  const [name, setName] = useState('')
  const [reason, setReason] = useState('')
  const ready = /^@?[a-zA-Z0-9_.]{1,60}$/.test(name.trim()) && reason.trim().length > 0
  const prospects = Object.values(shop.drafts)
  function add(e) {
    e.preventDefault()
    if (!ready) return
    const handle = name.trim(),
      key = idFor(handle)
    const existing = shop.drafts[key]
    const draft = {
      name: handle,
      pitch:
        'Hi ' +
        handle +
        ', I saw your work on ' +
        reason.trim() +
        '. Would you be open to discussing a collaboration?',
      ...existing,
      evidence: reason.trim(),
      reviewed: false,
    }
    editShop({ drafts: { ...shop.drafts, [key]: draft } })
    setReason('')
    setName('')
    open(people.find((p) => idFor(p.name) === key) ?? draft)
  }
  return (
    <div className="ms-cols">
      <section className="card panel ms-review">
        <h2>Creator shortlist</h2>
        <p>
          Save a public handle and the specific post or niche that makes them a fit. Ask your
          Teammate to research new prospects before adding them here.
        </p>
        <form onSubmit={add}>
          <label>
            Public handle
            <input
              value={name}
              maxLength={61}
              placeholder="@creator"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <label>
            What stood out?
            <input
              value={reason}
              maxLength={190}
              placeholder="A post, format or product category"
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button disabled={!ready} className="btn primary">
            {shop.drafts[idFor(name.trim())] ? 'Update match' : 'Prepare draft'}
            <I as={IconArrowRight} size={16} />
          </button>
        </form>
      </section>
      <section className="card panel">
        <h2>{units(prospects.length, 'saved creator')}</h2>
        {!prospects.length && <p>No pitches yet. Your first draft will appear here.</p>}
        {prospects.map((p) => (
          <button
            className="ms-row"
            key={idFor(p.name)}
            onClick={() => open(people.find((c) => idFor(c.name) === idFor(p.name)) ?? p)}
          >
            <b>{p.name}</b>
            <span>
              {p.reviewed ? 'Reviewed' : 'Draft'} <Next />
            </span>
          </button>
        ))}
      </section>
    </div>
  )
}
function Report({ ads, rows, open }) {
  const { go, growthTab } = useShop()
  const id = ads ? 'ads' : 'affiliates'
  const [query, search] = useState('')
  const [max, more] = useState(30)
  const matches = rows.filter((row) => row.name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <>
      <header>
        <div>
          <h2>{ads ? 'Campaign results' : 'Affiliate performance'}</h2>
          <p>
            {ads
              ? 'Spend and attributed Shop orders by campaign.'
              : 'Ranked by reported commissionable sales. Select a creator to review an incentive.'}
          </p>
        </div>
        <button className="btn" onClick={() => go('connections', { source: id })}>
          {rows.length ? 'Update' : 'Add'} {sources[id].name} <Next />
        </button>
      </header>
      {rows.length ? (
        <div>
          <input
            type="search"
            aria-label={ads ? 'Find campaign' : 'Find creator'}
            placeholder={ads ? 'Find campaign' : 'Find creator'}
            value={query}
            onChange={(e) => {
              search(e.target.value)
              more(30)
            }}
          />
          {matches.slice(0, max).map((row) => {
            const Tag = ads ? 'div' : 'button'
            return (
              <Tag
                key={row.name}
                className="ms-credit-row"
                onClick={ads ? undefined : () => open(row)}
              >
                <b>
                  {row.name}
                  <small>
                    {ads ? units(row.dates.size, 'day') : units(row.videos.size, 'video')}
                  </small>
                </b>
                <span>
                  {show(ads ? row.spend : row.sales, true)}
                  <small>{ads ? 'Spend' : 'Sales'}</small>
                </span>
                <span>
                  {show(row.orders)}
                  <small>Order credits</small>
                </span>
                <span>
                  {ads ? show(row.clicks) : show(row.commission, true)}
                  <small>{ads ? 'Clicks' : 'Commission'}</small>
                </span>
                {ads ? (
                  <span>
                    {row.spend > 0 && row.sales != null
                      ? (row.sales / row.spend).toFixed(2) + '×'
                      : '—'}
                    <small>ROAS</small>
                  </span>
                ) : (
                  <span className="ms-open">
                    Review <Next />
                  </span>
                )}
              </Tag>
            )
          })}
          {matches.length > max && (
            <button className="text-action" onClick={() => more(max + 30)}>
              Show more <Next />
            </button>
          )}
          {!matches.length && <p>No matches for this search.</p>}
        </div>
      ) : (
        <p className="ms-note">
          No results yet. Import a report from your own account to start. We won’t substitute sample
          results.
        </p>
      )}
      <p className="ms-subline">
        Missing values are shown as dashes. The same order may earn credit across multiple videos
        and campaigns. These results are not added to store sales.
      </p>
      <div className="ms-actionbar">
        <button className="btn" onClick={() => growthTab(ads ? 'audience' : 'scout')}>
          {ads ? 'Plan an audience test' : 'Open Creator Scout'} <Next />
        </button>
      </div>
    </>
  )
}
export default function Marketing() {
  const { shop, editShop, options, growthTab } = useShop()
  const [person, open] = useState(null)
  const { ads, affiliates } = shop.feeds
  const tab = options.tab ?? (ads && !affiliates ? 'ads' : 'affiliates')
  const creators = useMemo(() => activity(affiliates?.rows ?? [], 'creator'), [affiliates])
  const campaigns = useMemo(() => activity(ads?.rows ?? [], 'campaign'), [ads])
  return (
    <div className="ms-reports">
      <Segs
        label="Growth tools"
        items={[
          ['affiliates', 'Affiliates'],
          ['ads', 'TikTok Ads'],
          ['scout', 'Creator Scout'],
          ['audience', 'Audience test'],
        ]}
        value={tab}
        onChange={growthTab}
      />
      {tab === 'audience' ? (
        <AudienceTest
          value={shop.audience}
          onChange={(audience) => editShop({ audience })}
          isSample={false}
        />
      ) : tab === 'scout' ? (
        <Scout people={creators} open={open} />
      ) : (
        <Report
          key={tab}
          ads={tab === 'ads'}
          rows={tab === 'ads' ? campaigns : creators}
          open={open}
        />
      )}
      {person && <Creator person={person} dismiss={() => open(null)} />}
    </div>
  )
}
