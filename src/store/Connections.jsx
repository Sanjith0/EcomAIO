import React, { useEffect, useRef, useState } from 'react'
import {
  IconArrowRight,
  IconArrowUpRight,
  IconBuildingStore,
  IconCalendarEvent,
  IconCheck,
  IconChevronRight,
  IconCloudDownload,
  IconCopy,
  IconDownload,
  IconFileImport,
  IconPackage,
  IconShieldCheck,
  IconTruckDelivery,
  IconX,
} from '@tabler/icons-react'
import { I, Brand, Modal, Once, Segs, useShop, Tag } from '../core.jsx'
import { num, units } from '../model.js'
import { download, emptyStore } from './helpers.js'
import { sources, sourceIds, stores, requirements } from './sources.js'
import { parseFeed, maxBytes, fileLimit, snapshot, restoreSnapshot } from './parse.js'
import { withFeed } from './ledger.js'
import { begin, cancel, collect } from './inbox.js'

function Mark({ id, size = 25 }) {
  const { brand } = sources[id]
  const icon =
    id === 'supplies' ? IconPackage : id === 'calendar' ? IconCalendarEvent : IconTruckDelivery
  return brand ? <Brand name={brand} size={size} /> : <I as={icon} size={size} />
}
const dateText = (timestamp) =>
  timestamp
    ? new Date(timestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : 'Date unavailable'
const origins = { handoff: 'Teammate report', file: 'File import', backup: 'Restored report' }
// A seller who chose files in chat should land on files, not another invitation to connect.
const preferFiles = (shop) => shop.fileFirst ?? import.meta.env.VITE_SETUP_METHOD === 'files'

function WorkspaceSetup({ done, restore }) {
  const { shop, editShop, go, switchMode } = useShop()
  const [picked, pick] = useState(shop.selected)
  const [name, setName] = useState(shop.name)
  const [fileFirst, setFileFirst] = useState(preferFiles(shop))
  function choice(id) {
    const on = picked.includes(id)
    const spec = sources[id]
    const locked = Boolean(shop.feeds[id])
    return (
      <button
        type="button"
        key={id}
        disabled={locked}
        className="ms-source-choice"
        aria-pressed={on}
        onClick={() =>
          pick((current) => (on ? current.filter((key) => key !== id) : [...current, id]))
        }
      >
        <Mark id={id} />
        <span>
          <b>{spec.name}</b>
          <small>{locked ? 'Report imported' : spec.route}</small>
        </span>
        <span className="ms-tick" aria-hidden="true">
          {on && <I as={IconCheck} size={15} stroke={2.5} />}
        </span>
      </button>
    )
  }
  return (
    <section className="ms-start">
      <div className="ms-intro">
        <h2>What do you use to run your store?</h2>
        <p>
          {fileFirst
            ? 'Choose the reports you have. Preview each file in this tab without connecting any accounts.'
            : 'Choose your sources. Your Teammate will ask for permission in chat. You can also import files.'}
        </p>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!picked.length) return
          editShop({ name: name.trim(), selected: picked, fileFirst })
          done()
        }}
      >
        <div className="ms-preferences">
          <label className="ms-store-name">
            <I as={IconBuildingStore} size={20} />
            <input
              aria-label="Store name"
              placeholder="Store name (optional)"
              value={name}
              maxLength={55}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <Segs
            label="Start with"
            value={fileFirst}
            items={[
              [false, 'Use my Teammate'],
              [true, 'Import files'],
            ]}
            onChange={setFileFirst}
          />
        </div>
        <h3>Sales channels</h3>
        <div className="ms-channel-grid">{stores.map(choice)}</div>
        <h3>Shipping, operations and growth</h3>
        <div className="ms-choice-grid">
          {sourceIds.filter((key) => !stores.includes(key)).map(choice)}
        </div>
        <div className="ms-actionbar">
          <button type="submit" disabled={!picked.length} className="btn primary">
            Continue{picked.length ? ' with ' + picked.length : ''}{' '}
            <I as={IconArrowRight} size={17} />
          </button>
          {shop.selected.length > 0 ? (
            <button type="button" className="btn" onClick={done}>
              Cancel
            </button>
          ) : (
            <>
              <button type="button" className="btn" onClick={() => switchMode('launch')}>
                Explore sample orders
              </button>
              <button type="button" className="text-action" onClick={restore}>
                Restore reports
              </button>
              <button type="button" className="text-action" onClick={() => go('finder')}>
                Try my box dimensions
              </button>
            </>
          )}
        </div>
      </form>
      <p className="ms-trust">
        <I as={IconShieldCheck} size={17} />
        Selecting a source doesn’t connect it. No one else’s data or permissions carry over.
      </p>
    </section>
  )
}

function ImportFile({ id, onReport }) {
  const spec = sources[id]
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const select = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setLoading(true)
    setError('')
    try {
      if (!file.size || file.size > maxBytes)
        throw Error('Choose a non-empty file up to ' + fileLimit + '.')
      const report = parseFeed(id, await file.text())
      onReport({ ...report, asOf: Date.now(), via: 'file' })
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }
  return (
    <>
      <div className="ms-file">
        <I as={IconFileImport} size={28} />
        <h3>Choose a report</h3>
        <p>CSV, TSV or JSON · Up to {fileLimit} · USD</p>
        <label className="btn primary">
          {loading ? 'Checking…' : 'Choose file'}
          <input
            className="sr-only"
            aria-label={'Import ' + spec.name + ' report'}
            type="file"
            disabled={loading}
            onChange={select}
            accept=".csv,.tsv,.txt,.json"
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="ms-error">
          {error}
        </p>
      )}
      <div className="ms-copy">
        <h3>Required columns</h3>
        <p className="ms-columns">{spec.required.join(', ')}</p>
        <p>{requirements(id)}</p>
        <button
          type="button"
          className="text-action"
          onClick={() => download(id + '-layout.csv', spec.columns.join(',') + '\r\n', 'text/csv')}
        >
          <I as={IconDownload} size={17} /> Download CSV layout
        </button>
        <Once title="See all supported columns">
          <p className="ms-columns">{spec.columns.join(', ')}</p>
          <p>
            Use YYYY-MM-DD dates. Keep IDs as text. Leave unavailable amounts blank. A new report
            replaces the previous one for this source.
          </p>
        </Once>
      </div>
      <p className="footnote">
        Only listed fields are kept in this tab. Remove customer details, passwords and API keys
        before choosing a file.
      </p>
    </>
  )
}

function Handoff({ id, onReport }) {
  const spec = sources[id]
  const [box, setBox] = useState(null)
  const [info, notify] = useState('')
  const [error, setError] = useState('')
  const [busy, wait] = useState(false)
  const [copied, flag] = useState(false)
  const instruction = box
    ? spec.request +
      ' Use my own connection for this read only. Ask for missing permissions in a secure form and confirm the account, period and time zone before reading. Deliver the ' +
      id +
      ' report to my Commerce Manager inbox ' +
      box.code +
      '. No changes or purchases.'
    : ''
  const field = useRef(null)
  const mounted = useRef(true)
  const active = useRef(null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (active.current) cancel(active.current)
    }
  }, [])
  function stop() {
    if (active.current) cancel(active.current)
    active.current = null
    setBox(null)
    notify('')
    setError('')
    flag(false)
  }
  async function run() {
    wait(true)
    notify('')
    setError('')
    try {
      if (box) {
        const feed = await collect(box)
        if (!mounted.current) return
        if (!feed) return notify('No report yet. Return after your Teammate confirms delivery.')
        active.current = null
        onReport(feed)
      } else {
        const created = await begin(id)
        if (!mounted.current) {
          cancel(created)
          return
        }
        active.current = created
        setBox(created)
      }
    } catch (e) {
      stop()
      setError(e.message)
    } finally {
      wait(false)
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(instruction)
      flag(true)
    } catch {
      field.current?.select()
      notify('Request selected. Copy it, then paste it into your own Teammate.')
    }
  }
  return (
    <>
      <div className="ms-copy">
        <h3>{box ? 'Send this request to your Teammate' : 'Ask your Teammate for a report'}</h3>
        {box ? (
          <>
            <p>
              Keep this window open. This delivery address expires at {dateText(box.expires)}. It
              can’t be used to read a report.
            </p>
            <textarea
              value={instruction}
              aria-label="Setup request"
              readOnly
              ref={field}
              rows={6}
              onFocus={(e) => e.target.select()}
            />
            <button className="btn" onClick={copy}>
              <I as={copied ? IconCheck : IconCopy} />
              {copied ? 'Copied' : 'Copy setup request'}
            </button>
          </>
        ) : (
          <ol className="ms-steps">
            <li>Open a one-time inbox in this tab.</li>
            <li>
              Copy the request to your own E-commerce Manager. It will prompt you for any
              authorization needed for this report.
            </li>
            <li>Return here to check delivery, review the counts and import.</li>
          </ol>
        )}
      </div>
      <div className="ms-actionbar">
        <button className="btn primary" disabled={busy} onClick={run}>
          <I as={IconCloudDownload} size={18} />
          {busy ? 'Checking…' : box ? 'Check for report' : 'Open inbox'}
        </button>
        {box && (
          <button className="btn" disabled={busy} onClick={stop}>
            Close inbox
          </button>
        )}
      </div>
      {info && (
        <p role="status" className="ms-note">
          {info}
        </p>
      )}
      {error && (
        <p role="alert" className="ms-error">
          {error}
        </p>
      )}
      <p className="footnote">
        The inbox works only with a dashboard deployed by your own Teammate. It receives a single
        encrypted report, not account access. If you use a separate copy of the dashboard, choose
        Import file.
      </p>
    </>
  )
}

function FeedPreview({ report, apply, back }) {
  const { shop } = useShop()
  const { source: id, rows } = report
  const spec = sources[id]
  const order = spec.kind === 'order'
  const dates = rows
    .map((r) => r.date)
    .filter(Boolean)
    .sort()
  const active = shop.feeds[id]
  const existing = active?.rows.length ?? 0
  const missing = order ? rows.filter((o) => o.fulfillment === 'Unknown').length : 0
  const summaries = order
    ? [
        ['Merchant', rows.filter((o) => o.fulfillment === 'Merchant').length],
        ['Platform & FBA', rows.filter((o) => ['FBA', 'Platform'].includes(o.fulfillment)).length],
        ['Fulfillment unknown', missing],
      ]
    : []
  return (
    <>
      <div className="ms-copy">
        <span className="ms-kicker">{origins[report.via]}</span>
        <h3 className="ms-big">
          {num(rows.length)} {rows.length === 1 ? spec.units.replace(/s$/, '') : spec.units}
        </h3>
        {!!dates.length && (
          <p>
            {dates.at(0)}
            {dates.at(-1) !== dates.at(0) ? ' to ' + dates.at(-1) : ''}
          </p>
        )}
        {!!summaries.length && (
          <dl className="ms-summary">
            {summaries.map(([key, n]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{num(n)}</dd>
              </div>
            ))}
          </dl>
        )}
        {missing > 0 && (
          <p className="ms-note">
            Unknown fulfillment stays out of local packing and postage totals. Check the report’s
            fulfillment field.
          </p>
        )}
        {rows.length > 0 && (
          <Once title="Check the first record">
            <dl className="ms-summary">
              {spec.columns.map((k) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{rows[0][k] ?? '—'}</dd>
                </div>
              ))}
            </dl>
          </Once>
        )}
        <p>
          {active
            ? 'This replaces ' +
              units(existing, 'previous record') +
              ' and clears decisions and drafts tied to this source. '
            : 'This imports only the listed report. '}
          Amounts must be USD. Nothing is written to an account.
        </p>
      </div>
      <div className="ms-actionbar">
        <button className="btn primary" onClick={() => apply(report)}>
          {active ? 'Replace report' : 'Import report'} <I as={IconArrowRight} size={17} />
        </button>
        <button className="btn" onClick={back}>
          Cancel
        </button>
      </div>
    </>
  )
}

// One message for multiple selected reports, with separate short-lived keys
// and an explicit preview/confirmation for every individual source.
function RequestReports({ ids, dismiss }) {
  const { setShop, toast } = useShop()
  const [choices, choose] = useState(ids)
  const [items, change] = useState(null)
  const [busy, wait] = useState(false)
  const [detail, show] = useState(null)
  const [notice, tell] = useState('')
  const mounted = useRef(true),
    active = useRef(new Set()),
    field = useRef(null)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      for (const box of active.current) cancel(box)
      active.current.clear()
    }
  }, [])
  const waiting = items?.filter((item) => item.box) ?? []
  const message = [
    'Please prompt me for the missing permissions for these read-only reports in my own account. Confirm account, date range and time zone before reading. No changes, purchases, contacts or ongoing sync. Deliver only to these Commerce Manager inboxes:',
    ...waiting.map(
      ({ id, box }) => sources[id].name + ' (' + id + ', ' + box.code + '): ' + sources[id].request,
    ),
  ].join('\n')
  async function request() {
    wait(true)
    tell('')
    const batch = await Promise.all(
      choices.map(async (id) => {
        try {
          const box = await begin(id)
          if (mounted.current) active.current.add(box)
          else cancel(box)
          return { id, box }
        } catch (e) {
          return { id, error: e.message }
        }
      }),
    )
    if (mounted.current) {
      change(batch)
      wait(false)
    }
  }
  async function check() {
    wait(true)
    tell('')
    const checked = []
    // Decrypt one at a time to keep peak browser memory bounded.
    for (const item of items) {
      if (!mounted.current) return
      if (!item.box) {
        checked.push(item)
        continue
      }
      const { box, id } = item
      try {
        const report = await collect(box)
        if (report) {
          active.current.delete(box)
          checked.push({ id, report })
        } else checked.push(item)
      } catch (e) {
        active.current.delete(box)
        cancel(box)
        checked.push({ id, error: e.message })
      }
    }
    if (mounted.current) {
      change(checked)
      wait(false)
      if (checked.every((item) => !!item.box))
        tell('No reports yet. Check again when your Teammate confirms delivery.')
    }
  }
  function apply(report) {
    const id = report.source
    setShop((old) => withFeed(old, id, report))
    change((old) => old.map((item) => (item.id === id ? { id, done: true } : item)))
    show(null)
    toast(sources[id].name + ' report imported.')
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(message)
      tell('Copied. Paste this into the Teammate that set up this private dashboard.')
    } catch {
      field.current?.select()
      tell('Text selected. Copy the message and paste it into your own Teammate.')
    }
  }
  return (
    <Modal
      title={detail ? sources[detail.source].name : 'Request reports'}
      onClose={() => (detail ? show(null) : dismiss())}
    >
      <div className="modal-body ms-modal">
        {detail ? (
          <FeedPreview report={detail} apply={apply} back={() => show(null)} />
        ) : !items ? (
          <>
            <p>
              Choose which reports to request together. You’ll authorize each account in your
              Teammate, then review each report here before importing.
            </p>
            <div>
              {ids.map((id) => (
                <label key={id} className="ms-row ms-choice-label">
                  <Mark id={id} size={21} />
                  <b>{sources[id].name}</b>
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={choices.includes(id)}
                    onChange={(e) =>
                      choose(
                        e.target.checked ? [...choices, id] : choices.filter((key) => key !== id),
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <p className="footnote">
              Use the Teammate that deployed this dashboard. These one-time inboxes last 15 minutes.
              Open them after you’re ready to retrieve your reports.
            </p>
            <button className="btn primary" onClick={request} disabled={busy || !choices.length}>
              {busy ? 'Opening…' : 'Prepare one request'} <I as={IconArrowRight} size={17} />
            </button>
          </>
        ) : (
          <>
            {!!waiting.length && (
              <div className="ms-copy">
                <h3>Send to your Teammate</h3>
                <p>
                  Keep this panel open. Paste this message into your private Teammate and return
                  here to check for reports. Inboxes expire at {dateText(waiting[0].box.expires)}.
                </p>
                <textarea
                  value={message}
                  aria-label="Report requests"
                  readOnly
                  rows={5}
                  ref={field}
                  onFocus={(e) => e.target.select()}
                />
                <div className="ms-actionbar">
                  <button className="btn" onClick={copy}>
                    <I as={IconCopy} size={16} /> Copy request
                  </button>
                  <button className="btn primary" disabled={busy} onClick={check}>
                    {busy ? 'Checking…' : 'Check for reports'}
                  </button>
                </div>
              </div>
            )}
            {notice && (
              <p className="ms-note" role="status">
                {notice}
              </p>
            )}
            <div aria-live="polite">
              {items.map(({ id, box, report, done, error }) => (
                <div className="ms-row" key={id}>
                  <Mark id={id} size={20} />
                  <span>
                    <b>{sources[id].name}</b>
                    {error && <small className="warning">{error}</small>}
                  </span>
                  {report ? (
                    <button className="btn" disabled={busy} onClick={() => show(report)}>
                      Review {num(report.rows.length)} <I as={IconChevronRight} size={15} />
                    </button>
                  ) : (
                    <span className={done ? 'positive' : 'muted'}>
                      {done ? 'Imported' : box ? 'Waiting' : 'Unavailable'}
                    </span>
                  )}
                </div>
              ))}
            </div>
            <p className="footnote">
              Closing cancels unfinished inboxes and discards unimported previews. You can request a
              missing report again or use its file import.
            </p>
            <button className="btn" onClick={() => dismiss()}>
              Done
            </button>
          </>
        )}
      </div>
    </Modal>
  )
}

function Connection({ id, dismiss }) {
  const { shop, setShop, toast } = useShop()
  const spec = sources[id]
  const feed = shop.feeds[id]
  const [tab, choose] = useState(spec.request && !preferFiles(shop) ? 'teammate' : 'file')
  const [report, preview] = useState(null)
  const [removing, remove] = useState(false)
  const apply = (value) => {
    setShop((old) => withFeed(old, id, value))
    dismiss()
    toast(spec.name + (value ? ' report imported.' : ' report removed.'))
  }
  return (
    <Modal title={spec.name} onClose={dismiss}>
      <div className="modal-body ms-modal">
        <div className="ms-feed-head">
          <Mark id={id} size={32} />
          <div>
            <h3>{spec.route}</h3>
            <p>
              {feed
                ? origins[feed.via] + ' · ' + dateText(feed.asOf)
                : spec.request
                  ? 'No report yet'
                  : 'File import only'}
            </p>
          </div>
        </div>
        {report ? (
          <FeedPreview report={report} apply={apply} back={() => preview(null)} />
        ) : removing ? (
          <>
            <p>
              Remove this report and reset the related drafts and decisions? Your source account and
              saved files won’t change.
            </p>
            <div className="ms-actionbar">
              <button className="btn" onClick={() => remove(false)}>
                Keep report
              </button>
              <button className="btn primary" onClick={() => apply(null)}>
                Remove report
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              {spec.about}{' '}
              {spec.url && (
                <a className="ref" href={spec.url} target="_blank" rel="noreferrer">
                  {spec.link} <I as={IconArrowUpRight} size={15} />
                </a>
              )}
            </p>
            {spec.request && (
              <Segs
                value={tab}
                onChange={choose}
                label="Report method"
                items={[
                  ['teammate', 'Teammate'],
                  ['file', 'Import file'],
                ]}
              />
            )}
            {tab === 'teammate' ? (
              <Handoff id={id} onReport={preview} />
            ) : (
              <ImportFile id={id} onReport={preview} />
            )}
            {feed && (
              <button className="text-action" onClick={() => remove(true)}>
                Remove report
              </button>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

function Restore({ dismiss }) {
  const { setShop, toast } = useShop()
  const [backup, set] = useState(null)
  const [error, warn] = useState('')
  async function select(e) {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      if (file.size > 96 * 1024 * 1024)
        throw Error('This backup is too large. Restore one report at a time.')
      set(restoreSnapshot(await file.text()))
      warn('')
    } catch (err) {
      warn(err.message)
    }
  }
  return (
    <Modal title="Restore reports" kind="centered" onClose={dismiss}>
      <div className="modal-body ms-modal">
        {backup ? (
          <>
            <p>
              Replace the current workspace with {backup.name || 'My store'} and{' '}
              {units(Object.keys(backup.feeds).length, 'saved report')}? Current plans, reviews and
              drafts will be cleared. This does not restore any account access.
            </p>
            <div className="ms-actionbar">
              <button
                className="btn primary"
                onClick={() => {
                  setShop(backup)
                  dismiss(true)
                  toast('Reports restored. No accounts connected.')
                }}
              >
                Restore reports
              </button>
              <button className="btn" onClick={() => set(null)}>
                Cancel
              </button>
            </div>
          </>
        ) : (
          <>
            <p>
              Choose a report backup from this dashboard. You can review the store and report count
              before restoring.
            </p>
            <input type="file" aria-label="Report backup" accept=".json" onChange={select} />
            {error && (
              <p role="alert" className="ms-error">
                {error}
              </p>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}

export default function Connections() {
  const { shop, setShop, options, go, toast } = useShop()
  const [dialog, show] = useState(sourceIds.includes(options.source) ? options.source : null)
  const [editing, edit] = useState(Boolean(options.chooseSources))
  const [all, more] = useState(false)
  const [saving, save] = useState(false)
  const count = Object.keys(shop.feeds).length
  const ids = all ? sourceIds : shop.selected
  const reportIds = preferFiles(shop) ? [] : shop.selected.filter((id) => sources[id].request)
  const nextFile = !reportIds.length && shop.selected.find((id) => !shop.feeds[id])
  function dismiss(refresh = false) {
    show(null)
    if (refresh === true || options.source) {
      edit(false)
      go('connections')
    }
  }
  return (
    <>
      {editing || !shop.selected.length ? (
        <WorkspaceSetup done={() => go('connections')} restore={() => show('restore')} />
      ) : (
        <>
          <section className="ms-index">
            <div className="ms-index-header">
              <div className="ms-intro">
                <h2>{shop.name || 'My store'}</h2>
                <p>
                  {count
                    ? num(count) + ' of ' + units(shop.selected.length, 'report') + ' loaded.'
                    : 'No reports loaded.'}{' '}
                  {preferFiles(shop)
                    ? 'Choose a source to preview a file. No account connection is needed.'
                    : 'Use your own Teammate or import a file. Reports are snapshots, not ongoing syncs.'}
                </p>
              </div>
              <div className="ms-actionbar">
                <button
                  className="btn"
                  onClick={() => {
                    edit(true)
                    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
                  }}
                >
                  Choose sources
                </button>
                {reportIds.length > 0 && (
                  <button
                    className={'btn' + (count ? '' : ' primary')}
                    onClick={() => show(reportIds.length === 1 ? reportIds[0] : 'request')}
                  >
                    <I as={IconCloudDownload} size={18} />{' '}
                    {reportIds.length === 1 ? 'Request report' : 'Request reports'}
                  </button>
                )}
                {nextFile && (
                  <button
                    className={'btn' + (count ? '' : ' primary')}
                    onClick={() => show(nextFile)}
                  >
                    <I as={IconFileImport} size={18} /> Import {sources[nextFile].name}
                  </button>
                )}
                {!!count && (
                  <button className="btn primary" onClick={() => go('overview')}>
                    View store <I as={IconArrowRight} />
                  </button>
                )}
              </div>
            </div>
            <div className="ms-sources">
              {['Orders', 'Shipping', 'Fulfillment', 'Growth'].map((group) => {
                const rows = ids.filter((id) => sources[id].group === group)
                if (!rows.length) return null
                return (
                  <section key={group}>
                    <h3>{group}</h3>
                    {rows.map((id) => {
                      const spec = sources[id],
                        feed = shop.feeds[id]
                      return (
                        <button key={id} className="ms-source-row" onClick={() => show(id)}>
                          <Mark id={id} />
                          <span>
                            <b>{spec.name}</b>
                            <small>
                              {feed
                                ? units(feed.rows.length, 'row') + ' · ' + dateText(feed.asOf)
                                : spec.route}
                            </small>
                          </span>
                          <Tag dot={false} type={feed ? 'info' : 'neutral'}>
                            {feed
                              ? origins[feed.via]
                              : spec.request && !preferFiles(shop)
                                ? 'Teammate or file'
                                : 'File import'}
                          </Tag>
                          <span className="ms-open">
                            {feed
                              ? 'Update'
                              : preferFiles(shop) || !spec.request
                                ? 'Import'
                                : 'Set up'}
                            <I as={IconChevronRight} size={15} />
                          </span>
                        </button>
                      )
                    })}
                  </section>
                )
              })}
            </div>
            {shop.selected.length < sourceIds.length && (
              <button className="text-action" onClick={() => more(!all)}>
                {all ? 'Show selected sources' : 'Show all sources'}
              </button>
            )}
          </section>
          <section className="ms-private">
            <div>
              <h3>Keep a private copy</h3>
              <p>
                Reports stay in this tab until you refresh or clear it. Save a local backup to use
                them again. Drafts and decisions aren’t included.
              </p>
            </div>
            <div className="ms-actionbar">
              {!!count && (
                <button className="btn" onClick={() => save(true)}>
                  <I as={IconDownload} size={16} /> Save reports
                </button>
              )}
              <button className="btn" onClick={() => show('restore')}>
                Restore reports
              </button>
              <button className="text-action" onClick={() => show('clear')}>
                Clear workspace
              </button>
            </div>
            {saving && (
              <div className="ms-note">
                <p>
                  This file contains unencrypted business data. Save it only on a private device.
                </p>
                <div className="ms-actionbar">
                  <button
                    className="btn"
                    onClick={() => {
                      download('commerce.snapshot.json', snapshot(shop), 'application/json')
                      save(false)
                    }}
                  >
                    Download JSON
                  </button>
                  <button className="text-action" onClick={() => save(false)}>
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
      {sourceIds.includes(dialog) && <Connection key={dialog} id={dialog} dismiss={dismiss} />}
      {dialog === 'request' && <RequestReports ids={reportIds} dismiss={dismiss} />}
      {dialog === 'restore' && <Restore dismiss={dismiss} />}
      {dialog === 'clear' && (
        <Modal title="Clear this workspace?" kind="centered" onClose={dismiss}>
          <div className="modal-body ms-modal">
            <p>
              This removes imported reports, settings, drafts and decisions from this tab. Your
              seller accounts and files will not change.
            </p>
            <div className="ms-actionbar">
              <button className="btn" onClick={dismiss}>
                Cancel
              </button>
              <button
                className="btn primary"
                onClick={() => {
                  setShop(emptyStore())
                  dismiss(true)
                  toast('Workspace cleared.')
                }}
              >
                <I as={IconX} size={16} /> Clear workspace
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
