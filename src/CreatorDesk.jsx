import React, { useId, useRef, useState } from 'react'
import {
  IconArrowUpRight,
  IconBookmark,
  IconBookmarkFilled,
  IconCheck,
  IconChevronRight,
  IconCopy,
  IconPlayerPlayFilled,
} from '@tabler/icons-react'
import { I, Picture, Select, useShop } from './core.jsx'
import { products } from './model.js'
import { prospects } from './prospects.js'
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
          ? 'Approved in this demo only. Editing the draft clears approval.'
          : 'Sample creators only. Approving a draft won’t send a message.'}
      </p>
    </div>
  )
}

export default function CreatorDesk({ saved, onSave, toast }) {
  const { open, playDemo } = useShop()
  const { shortlist = [], drafts = {}, approved = [], source = 'all', selected } = saved
  const shown = prospects.filter(
    (p) =>
      source === 'all' ||
      (source === 'shortlist' ? shortlist.includes(p.code) : source === p.source),
  )
  const person = shown.find((p) => p.code === selected) ?? shown[0]
  const code = person?.code
  const added = shortlist.includes(code)
  const reviewed = approved.includes(code)
  const after = shown.indexOf(person) + 1
  const pending = [...shown.slice(after), ...shown.slice(0, after)].find(
    (p) => !approved.includes(p.code),
  )

  function save(patch) {
    onSave({ ...saved, selected: code, ...patch })
  }

  function toggleShortlist() {
    save({ shortlist: added ? shortlist.filter((item) => item !== code) : [...shortlist, code] })
    toast(person.name + (added ? ' removed from shortlist.' : ' added to shortlist.'))
  }

  const withoutCurrent = approved.filter((item) => item !== code)

  return (
    <section className="card scout" aria-label="Creator outreach">
      <header className="scout-toolbar">
        <h2>Creator outreach</h2>
        <div className="scout-progress" role="status">
          <div aria-hidden="true">
            {prospects.map((p, i) => (
              <span className={i < approved.length ? 'done' : ''} key={p.code} />
            ))}
          </div>
          {approved.length} of {prospects.length} approved
        </div>
        <Select
          label="Filter creator matches"
          value={source}
          onChange={(source) => save({ source })}
        >
          <option value="all">All matches ({prospects.length})</option>
          <option value="lookalike">Like past winners</option>
          <option value="competitor">Competitor mentions</option>
          <option value="shortlist">Shortlist ({shortlist.length})</option>
        </Select>
        <button className="btn scout-watch" onClick={() => playDemo(7.5, 'creators')}>
          <I as={IconPlayerPlayFilled} size={16} /> Watch outreach
        </button>
      </header>
      {!person ? (
        <div className="scout-empty">
          <I as={IconBookmark} size={28} />
          <h3>Your shortlist is empty</h3>
          <p className="muted">Shortlist a creator to review their pitch here.</p>
          <button className="btn" onClick={() => save({ source: 'all' })}>
            Browse matches
          </button>
        </div>
      ) : (
        <div className="scout-workspace">
          <div
            className="scout-grid"
            role="group"
            aria-label="Creator matches"
            data-count={shown.length}
          >
            {shown.map((p) => {
              const [first, last] = p.name.split(' ')
              const isApproved = approved.includes(p.code)
              const isSaved = shortlist.includes(p.code)
              return (
                <button
                  key={p.code}
                  aria-label={
                    'View draft for ' +
                    p.name +
                    (isApproved ? ', approved' : '') +
                    (isSaved ? ', shortlisted' : '')
                  }
                  aria-pressed={code === p.code}
                  onClick={() => save({ selected: p.code })}
                >
                  <img src={'./studio/' + p.code + '.webp'} width="240" height="320" alt="" />
                  <span className="scout-caption">
                    <strong>
                      {first}
                      <span> {last}</span>
                    </strong>
                    <span>{products[p.product].name}</span>
                  </span>
                  {isSaved && <I as={IconBookmarkFilled} className="scout-mark" />}
                  {isApproved && <I as={IconCheck} stroke={2.6} className="scout-check" />}
                </button>
              )
            })}
          </div>
          <article className="scout-profile" aria-label={person.name}>
            <div className="scout-line scout-identity">
              <div>
                <h3>{person.name}</h3>
                <p className="muted">
                  {person.handle} · {person.audience} followers
                </p>
              </div>
              <button
                className="btn"
                aria-pressed={added}
                aria-label={
                  (added ? 'Remove ' : 'Add ') +
                  person.name +
                  (added ? ' from shortlist' : ' to shortlist')
                }
                onClick={toggleShortlist}
              >
                <I as={added ? IconBookmarkFilled : IconBookmark} size={17} />
                {added ? 'Shortlisted' : 'Shortlist'}
              </button>
            </div>
            <div className="scout-fit">
              <Picture item={person.product} size={76} />
              <strong>{products[person.product].name}</strong>
              {person.source === 'lookalike' ? (
                <button
                  className="scout-text"
                  onClick={() => open('video', person.product)}
                  title="Inspect affiliate video"
                >
                  {person.match} <I as={IconArrowUpRight} size={15} />
                </button>
              ) : (
                <span>{person.match}</span>
              )}
              <p>{person.reason}</p>
            </div>
            <DraftEditor
              key={code}
              person={person}
              value={drafts[code] ?? person.draft}
              approved={reviewed}
              changeText={(value) =>
                save({ drafts: { ...drafts, [code]: value }, approved: withoutCurrent })
              }
              toggleApproval={() =>
                save({ approved: reviewed ? withoutCurrent : [...approved, code] })
              }
              next={pending && (() => save({ selected: pending.code }))}
            />
          </article>
        </div>
      )}
    </section>
  )
}
