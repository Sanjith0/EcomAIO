import React, { useId, useRef, useState } from 'react'
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconBookmark,
  IconBookmarkFilled,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconPlayerPause,
  IconPlayerPlay,
} from '@tabler/icons-react'
import { I, Picture, Select, useShop } from './core.jsx'
import { products } from './model.js'
import { prospects } from './prospects.js'
import { SwarmLayer, SwarmMark } from './swarm/SwarmLayer.jsx'
import {
  agents,
  duration,
  laneAt,
  progress,
  statusLine,
  useOutreachRun,
} from './creator/outreach.js'
import './creator-desk.css'

function DraftEditor({ person, value, approved, changeText, toggleApproval, next }) {
  const id = useId()
  const input = useRef(null)
  const [previous, setPrevious] = useState(null)
  const [copied, setCopied] = useState('')
  const valid = Boolean(value.trim())
  const original = value === person.draft
  const longPitch =
    'Hi ' + person.name.split(' ')[0] + ', I’m with Ridgeline Supply. ' + person.pitch

  async function copy() {
    const field = input.current
    try {
      await navigator.clipboard.writeText(value)
      if (field.value === value) setCopied('Copied')
    } catch {
      if (!field.isConnected || field.value !== value) return
      field.focus()
      field.select()
      setCopied('Text selected. Copy it manually.')
    }
  }

  function edit(text, undo = null) {
    setPrevious(undo)
    setCopied('')
    changeText(text)
  }

  return (
    <div className="scout-editor">
      <div className="scout-line">
        <label htmlFor={id}>Outreach draft</label>
        <button
          className="scout-text"
          onClick={() => {
            if (!original) edit(person.draft, value === longPitch ? null : value)
            else edit(previous ?? longPitch)
          }}
        >
          {!original ? 'Restore original' : previous !== null ? 'Undo restore' : 'Use longer pitch'}
        </button>
      </div>
      <div className="scout-field">
        <textarea
          ref={input}
          id={id}
          aria-describedby={id + '-status'}
          rows={3}
          placeholder={'Write a pitch for ' + person.handle}
          value={value}
          onChange={(event) => edit(event.target.value)}
        />
        <div className="scout-line" id={id + '-status'}>
          <span role="status">
            {approved ? (
              <span className="scout-approved">
                <I as={IconCheck} size={16} /> Approved · Unsent
              </span>
            ) : !valid ? (
              'Write a message to approve it.'
            ) : (
              'Unsent'
            )}
          </span>
          <span>{[...value].length} characters</span>
        </div>
      </div>
      <div className="scout-line scout-actions">
        <button className="btn" onClick={copy} disabled={!valid}>
          <I as={copied === 'Copied' ? IconCheck : IconCopy} size={17} />
          {copied === 'Copied' ? copied : 'Copy draft'}
        </button>
        {approved && (
          <button className="scout-text" onClick={toggleApproval}>
            Undo approval
          </button>
        )}
        {!approved ? (
          <button className="btn primary" disabled={!valid} onClick={toggleApproval}>
            <I as={IconCheck} /> Approve draft
          </button>
        ) : next ? (
          <button className="btn primary" onClick={next}>
            Next draft <I as={IconChevronRight} size={17} />
          </button>
        ) : null}
      </div>
      <span role="status" className={copied && copied !== 'Copied' ? 'scout-manual' : 'sr-only'}>
        {copied}
      </span>
      <p className="footnote">
        {approved
          ? 'Editing this draft clears approval.'
          : 'Approval saves your decision without sending.'}
      </p>
    </div>
  )
}

function ProductFit({ person, active }) {
  const { open } = useShop()
  return (
    <div className="scout-fit">
      <Picture item={person.product} size={40} />
      <div>
        <strong>{products[person.product].name}</strong>
        {person.source === 'lookalike' ? (
          <button
            className="scout-text"
            disabled={active}
            onClick={() => open('video', person.product)}
            title="Inspect affiliate video"
          >
            {person.match} <I as={IconArrowUpRight} size={14} />
          </button>
        ) : (
          <span>{person.match}</span>
        )}
      </div>
    </div>
  )
}

function Shortlist({ person, added, toggle, compact, active }) {
  const label =
    (added ? 'Remove ' : 'Add ') + person.name + (added ? ' from shortlist' : ' to shortlist')
  return (
    <button
      className={compact ? 'icon-button scout-bookmark' : 'btn'}
      aria-label={label}
      title={label}
      aria-pressed={added}
      onClick={toggle}
      disabled={active}
    >
      <I as={added ? IconBookmarkFilled : IconBookmark} size={18} />
      {!compact && (added ? 'Shortlisted' : 'Shortlist')}
    </button>
  )
}

function CreatorLane({ person, value, approved, added, toggle, review, staged, run }) {
  const { active, time } = run
  const { code, name, reason } = person
  const valid = Boolean(value.trim())
  const keep = approved || value !== person.draft
  const lane = laneAt(person, time, keep, approved, valid)
  const writing = active && !keep && lane.phase === 'pitch'
  const typed = writing ? value.slice(0, Math.floor(lane.fraction * value.length)) : value
  const showDraft = keep || (active ? writing || lane.phase === 'check' : staged)
  const fade = active ? lane.fade : 1
  return (
    <article
      className={'scout-lane scout-' + code}
      data-phase={active ? lane.phase : ''}
      style={active ? lane.style : undefined}
      aria-label={name}
    >
      <div className="scout-creator">
        <button
          className="scout-profile"
          onClick={review}
          disabled={active}
          aria-label={'View draft for ' + name}
        >
          <img
            className="scout-portrait"
            src={'./studio/' + code + '.webp'}
            alt=""
            width="240"
            height="320"
          />
          <strong>{name}</strong>
          <span>
            {person.handle} <span>· {person.audience}</span>
          </span>
        </button>
        <Shortlist person={person} added={added} toggle={toggle} active={active} compact />
      </div>
      <ProductFit person={person} active={active} />
      <div className="scout-copy" data-draft={showDraft}>
        <p
          style={{
            opacity: fade,
            transform: 'translateY(' + (showDraft ? 5 : -5) * (1 - fade) + 'px)',
          }}
        >
          {showDraft ? (valid ? typed : 'Add a pitch before approving.') : reason}
          {writing && <span className="scout-caret" />}
        </p>
      </div>
      <div className="scout-outcome">
        {active ? (
          <div className="scout-task" data-complete={lane.complete}>
            {lane.complete ? (
              <I as={IconCheck} size={16} />
            ) : (
              <span
                className="scout-spinner"
                style={{ transform: 'rotate(' + lane.rotation + 'deg)' }}
              />
            )}
            {lane.outcome}
          </div>
        ) : (
          <button
            className="btn"
            onClick={review}
            data-approved={approved}
            aria-label={(approved ? 'Review approved draft for ' : 'Review draft for ') + name}
          >
            {approved && <I as={IconCheck} size={16} />}
            {approved ? 'Approved' : showDraft ? 'Review draft' : 'View draft'}
            <I as={IconChevronRight} size={16} />
          </button>
        )}
      </div>
    </article>
  )
}

export default function CreatorDesk({ saved, onSave, toast, audience }) {
  const { motion } = useShop()
  const { shortlist = [], drafts = {}, approved = [], source = 'all', selected } = saved
  const [editing, setEditing] = useState(false)
  const workspace = useRef(null)
  const valueFor = (person) => drafts[person.code] ?? person.draft
  const total = prospects.length
  const valid = prospects.filter((p) => valueFor(p).trim()).length

  function save(patch) {
    onSave({ ...saved, ...patch })
  }

  const run = useOutreachRun(motion?.creatorTime, () => {
    // Materialize only missing drafts. Replaying never resets a local edit or approval.
    save({
      staged: true,
      drafts: { ...Object.fromEntries(prospects.map((p) => [p.code, p.draft])), ...drafts },
    })
    setEditing(false)
  })
  const { active, time, paused } = run
  const staged = saved.staged || time >= duration
  const filter = active || motion?.creatorTime >= duration ? 'all' : source
  const shown = prospects.filter(
    (p) =>
      filter === 'all' ||
      (filter === 'shortlist' ? shortlist.includes(p.code) : p.source === filter),
  )
  const person = shown.find((p) => p.code === selected) ?? shown[0]
  const review = editing && person && !active
  const code = person?.code
  const reviewed = approved.includes(code)
  const withoutCurrent = approved.filter((item) => item !== code)
  const after = shown.indexOf(person) + 1
  const pending = [...shown.slice(after), ...shown.slice(0, after)].find(
    (p) => !approved.includes(p.code),
  )

  function toggleShortlist(p) {
    const added = shortlist.includes(p.code)
    save({
      shortlist: added ? shortlist.filter((item) => item !== p.code) : [...shortlist, p.code],
    })
    toast(p.name + (added ? ' removed from shortlist.' : ' added to shortlist.'))
    if (added && source === 'shortlist' && shown.length === 1) setEditing(false)
  }

  function select(p) {
    save({ selected: p.code })
    setEditing(true)
    requestAnimationFrame(() => {
      const field = workspace.current?.querySelector('.scout-spotlight')
      field?.focus({ preventScroll: true })
      field?.scrollIntoView({ block: 'nearest' })
    })
  }

  function close() {
    setEditing(false)
    requestAnimationFrame(() =>
      workspace.current?.querySelector('.scout-' + code + ' .scout-outcome button')?.focus(),
    )
  }

  const summary = statusLine(run, staged, valid, approved.length)
  const showPitches = active ? time >= 2.74 : staged
  const unlisted = shown.filter((p) => !shortlist.includes(p.code))
  function addMatches() {
    save({ shortlist: [...shortlist, ...unlisted.map((p) => p.code)] })
    toast(
      unlisted.length === 1
        ? unlisted[0].name + ' added to shortlist.'
        : unlisted.length + ' creators added to shortlist.',
    )
  }

  return (
    <section
      className="scout"
      ref={workspace}
      aria-label="Creator outreach"
      onKeyDown={(event) => {
        if (review && event.key === 'Escape') close()
      }}
    >
      <header className="scout-toolbar">
        <div>
          <h2>
            {review
              ? 'Review a pitch'
              : showPitches
                ? 'Draft personal pitches'
                : 'Find new creators'}
          </h2>
          <p role="status">{summary}</p>
        </div>
        {active ? (
          <div className="scout-controls">
            <button className="btn" onClick={run.toggle}>
              <I as={paused ? IconPlayerPlay : IconPlayerPause} size={16} />{' '}
              {paused ? 'Resume' : 'Pause'}
            </button>
            <button className="btn" onClick={run.cancel} title="Cancel Liveswarm (Esc)">
              Cancel
            </button>
          </div>
        ) : (
          <div className="scout-controls">
            <Select
              label="Filter creator matches"
              value={filter}
              onChange={(source) => {
                save({ source })
                setEditing(false)
              }}
            >
              <option value="all">All matches ({total})</option>
              <option value="lookalike">Like past winners</option>
              <option value="competitor">Competitor mentions</option>
              <option value="shortlist">Shortlist ({shortlist.length})</option>
            </Select>
            <button
              className="btn scout-run"
              onClick={run.start}
              title="Stage pitches for all four creators without sending"
            >
              <SwarmMark size={20} /> {staged ? 'Replay Liveswarm' : 'Run Liveswarm'}
            </button>
          </div>
        )}
      </header>
      <div className="scout-meter" aria-hidden="true">
        {active && <span style={{ transform: 'scaleX(' + progress(time, 0, duration) + ')' }} />}
      </div>
      {!person ? (
        <div className="scout-empty">
          <I as={IconBookmark} size={28} />
          <h3>Your shortlist is empty</h3>
          <p className="muted">Shortlist a creator to review their pitch here.</p>
          <button className="btn" onClick={() => save({ source: 'all' })}>
            Browse matches
          </button>
        </div>
      ) : review ? (
        <div
          className="scout-spotlight"
          tabIndex={-1}
          aria-label={'Review draft for ' + person.name}
        >
          <div className="scout-line">
            <button className="scout-text" onClick={close}>
              <I as={IconArrowLeft} size={16} /> Back to matches
            </button>
            <div className="scout-switcher" role="group" aria-label="Choose a draft">
              {shown.map((p) => (
                <button
                  key={p.code}
                  aria-label={'View draft for ' + p.name}
                  aria-pressed={p.code === code}
                  onClick={() => select(p)}
                >
                  <img src={'./studio/' + p.code + '.webp'} width="36" height="36" alt="" />
                </button>
              ))}
            </div>
          </div>
          <div className="scout-review">
            <div className="scout-context">
              <img
                className="scout-face"
                src={'./studio/' + code + '.webp'}
                width="144"
                height="192"
                alt=""
              />
              <div>
                <h3>{person.name}</h3>
                <span>{person.handle}</span>
                <span>{person.audience} followers</span>
                <Shortlist
                  person={person}
                  added={shortlist.includes(code)}
                  toggle={() => toggleShortlist(person)}
                />
              </div>
              <ProductFit person={person} />
              <p>{person.reason}</p>
            </div>
            <DraftEditor
              key={code}
              person={person}
              value={valueFor(person)}
              approved={reviewed}
              changeText={(value) =>
                save({ drafts: { ...drafts, [code]: value }, approved: withoutCurrent })
              }
              toggleApproval={() =>
                save({ approved: reviewed ? withoutCurrent : [...approved, code] })
              }
              next={pending && (() => select(pending))}
            />
          </div>
        </div>
      ) : (
        <div
          className="scout-deck"
          aria-label="Creator matches"
          aria-busy={active}
          data-pitches={showPitches}
          data-count={shown.length}
        >
          {shown.map((p) => (
            <CreatorLane
              key={p.code}
              person={p}
              value={valueFor(p)}
              approved={approved.includes(p.code)}
              added={shortlist.includes(p.code)}
              toggle={() => toggleShortlist(p)}
              review={() => select(p)}
              staged={staged}
              run={run}
            />
          ))}
        </div>
      )}
      <footer className="scout-line scout-foot">
        <span>Sample profiles · Drafts stay unsent</span>
        <span>
          {approved.length} of {total} approved
        </span>
        {!active && !review && unlisted.length > 0 && (
          <button className="btn ghost" onClick={addMatches}>
            <I as={IconBookmark} size={16} /> Shortlist {unlisted.length}{' '}
            {unlisted.length === 1 ? 'match' : 'matches'}
          </button>
        )}
        {audience && !active && (
          <button className="btn ghost" onClick={audience}>
            Test two audiences <I as={IconArrowRight} size={16} />
          </button>
        )}
      </footer>
      {active && <SwarmLayer time={time} agents={agents} />}
    </section>
  )
}
