import React from 'react'
import {
  IconArrowRight,
  IconBookmark,
  IconBookmarkFilled,
  IconCheck,
  IconCircleCheckFilled,
  IconLock,
  IconPencil,
  IconShoppingBag,
} from '@tabler/icons-react'
import { LiveSwarm, OwnerCursor } from './LiveSwarm.jsx'
import { colors } from './liveswarm.js'
import {
  story,
  mix,
  out,
  fly,
  transition,
  ramp,
  progress,
  trackLeft,
  scoutTime,
  matchTime,
  draftTime,
  draftDone,
  reviewAt,
} from './story.js'

const profiles = story.profiles
const origin = { x: 961, y: 523 }

export const scouts = profiles.map((p, i) => {
  const x = trackLeft(i),
    sc = scoutTime(i),
    m = matchTime(i),
    draft = draftTime(i)
  const born = 7.62 + [0, 0.2, 0.33, 0.11][i]
  return {
    index: i,
    label: p.task,
    start: born,
    end: 22.49 + 0.025 * i,
    origin,
    clicks: [sc, m, draft, draftDone(i) + 0.2],
    track: [
      [born, origin.x, origin.y],
      [born + 0.98, x + 70 + i * 21, 451 + (i % 2) * 69],
      [born + 1.15, x + 70 + i * 21, 451 + (i % 2) * 69],
      [sc - 0.41, x + 207, 430 + (i % 2) * 44],
      [sc - 0.06, x + 189 - i * 14, 558 - i * 14],
      [sc + 0.33, x + 189 - i * 14, 558 - i * 14],
      [m - 0.66, x + 214 - i * 12, 521],
      [m - 0.11, x + 231, 852],
      [m + 0.23, x + 231, 852],
      [m + 0.93, x + 130 + i * 11, 483 + (i % 2) * 47],
      [14.47, x + 130 + i * 11, 483 + (i % 2) * 47],
      [15.42, x + 211, 339 + i * 4],
      [draft - 0.12, x + 98, 574],
      [draft + 0.06, x + 98, 574],
      [draft + 0.72, x + 198, 341 + (i % 2) * 21],
      [draft + 2.47, x + 188 - i * 12, 323 + (i % 2) * 19],
      [draftDone(i) - 0.74, x + 184 + i * 5, 336 + i * 5],
      [draftDone(i) + 0.11, x + 229, 884],
      [draftDone(i) + 0.39, x + 229, 884],
      [draftDone(i) + 0.91, x + 228, 872],
      [22.05 + i * 0.06, x + 228, 872],
      [22.65, 960, 920],
    ],
  }
})

const photo = (p) => './studio/' + p.code + '.webp'
export function Prospect({ t, p, i, draft, review }) {
  const sc = scoutTime(i),
    match = matchTime(i)
  const appear = out(t, 7.23 + i * 0.071, 8.42 + i * 0.04)
  const scroll = transition(t, sc - 1.78, sc - 0.12)
  const clicked = out(t, sc, sc + 0.37)
  const saved = out(t, match, match + 0.29)
  const ready = out(t, draftDone(i), draftDone(i) + 0.38)
  const part = progress(t, draftTime(i), draftDone(i))
  const reviewing = i === 0 ? review : 0
  const gone = i === 0 ? 0 : review
  const current = mix(1, 0, draft)
  const accent = colors[i].soft
  const edge = mix(258, 249, draft)
  const width = mix(421, 534, reviewing)
  const height = mix(mix(662, 276, draft), 669, reviewing)
  const y = mix(edge, 232, reviewing) + 76 * (1 - appear)
  const x = mix(trackLeft(i), 156, reviewing) + gone * 390
  const contentAlpha = 1 - ramp(reviewing, 0, 0.32)
  const turn = (1 - appear) * ((i - 1.5) * 4.2)
  const dim = t < sc ? 0.4 : 0
  return (
    <div
      className="cm-profile"
      style={{
        top: y,
        left: x,
        width,
        opacity: appear * (1 - gone),
        zIndex: 4 - i,
        height: mix(mix(662, 671, draft), 669, reviewing),
        transform: 'perspective(1600px) rotateY(' + turn + 'deg) translateY(' + -72 * gone + 'px)',
        '--scout-color': accent,
      }}
    >
      <div className="cm-paper" style={{ opacity: draft * contentAlpha }}>
        <div className="cm-message-head">
          <img src={'./images/gear' + p.product + '.webp'} alt="" />
          <strong>{p.productName}</strong>
        </div>
        <div className="cm-message-text">
          {p.draft.slice(0, Math.floor(p.draft.length * part))}
          {part < 1 && (
            <span
              className="cm-insertion"
              style={{ background: colors[i].deep, opacity: 0.76 + 0.24 * Math.sin(t * 12) }}
            />
          )}
        </div>
        <div className="cm-message-status">
          {ready === 0 ? (
            <>
              <IconPencil size={22} stroke={1.7} />
              Writing draft
            </>
          ) : (
            <span style={fly(t, draftDone(i), 0.36, 6)}>
              <IconCheck size={25} stroke={2.1} />
              Ready for review
            </span>
          )}
        </div>
      </div>
      <div
        className="cm-discovery-photo"
        style={{
          height,
          borderRadius:
            '26px 26px ' +
            26 * (1 - draft + reviewing) +
            'px ' +
            26 * (1 - draft + reviewing) +
            'px',
        }}
      >
        <div
          className="cm-scan-reel"
          style={{ transform: 'translateY(' + 2 * 662 * (1 - scroll) + 'px)' }}
        >
          {[0, 1, 2].map((n) => {
            const src = n === 0 ? photo(p) : './images/camp' + ((i + 2 - n) % 4) + '.webp'
            return (
              <div
                className="cm-scrolling-frame"
                key={n}
                style={{ top: -662 * n, height: n === 0 ? height : 662 }}
              >
                <img
                  alt=""
                  src={src}
                  style={{
                    transform:
                      'scale(' +
                      (1.14 - 0.1 * clicked + 0.042 * Math.sin((t + i) * 0.67) + 0.037 * review) +
                      ')',
                    objectPosition: '50% ' + (32 - 8 * draft + 10 * reviewing) + '%',
                  }}
                />
              </div>
            )
          })}
        </div>
        <div className="cm-scan-shade" style={{ opacity: (1 - draft) * dim }} />
        <div
          className="cm-scan-line"
          style={{ opacity: fadeScan(t, sc), top: 2 + 95 * progress(t, 8.32, sc + 0.11) + '%' }}
        />
        <div className="cm-picture-shadow" />
        <div className="cm-category" style={{ opacity: current + reviewing }}>
          <span style={{ background: accent }} />
          {p.topic}
        </div>
        <div
          className="cm-caption"
          style={{
            bottom: mix(mix(115, 19, draft), 37, reviewing),
            opacity: out(t, sc - 0.28, sc + 0.18),
          }}
        >
          <div
            className="cm-origin"
            style={{ height: mix(mix(38, 0, draft), 44, reviewing), opacity: current + reviewing }}
          >
            {p.origin}
          </div>
          <div
            className="cm-creator-name"
            style={{ fontSize: mix(mix(45, 36, draft), 53, reviewing) }}
          >
            {p.name}
          </div>
          <div
            className="cm-followers"
            style={{ fontSize: mix(mix(22, 19, draft), 25, reviewing) }}
          >
            {draft > 0.5 && reviewing < 0.5 ? p.handle : p.audience + ' followers'}
          </div>
        </div>
        <div
          className="cm-shortlist"
          style={{
            background: t >= match ? accent : 'rgba(6,20,21,.74)',
            color: t >= match ? '#081413' : '#fff',
            opacity: clicked * (1 - ramp(draft, 0, 0.4)),
            transform: 'scale(' + (1 - 0.033 * Math.sin(Math.PI * saved)) + ')',
          }}
        >
          {t < match ? (
            <>
              <IconBookmark size={26} stroke={1.7} /> Shortlist
            </>
          ) : (
            <>
              <IconBookmarkFilled size={24} /> Shortlisted
            </>
          )}
        </div>
      </div>
      <div
        className="cm-photo-edge"
        style={{ borderColor: accent, opacity: (0.45 * clicked + 0.55 * saved) * current }}
      />
    </div>
  )
}

function fadeScan(t, sc) {
  return out(t, 8.2, 8.42) * (1 - ramp(t, sc - 0.05, sc + 0.1))
}

function ActorReview({ t }) {
  const p = profiles[0]
  const approved = t >= reviewAt
  const extent = transition(t, 22.49, 23.68)
  const accepted = out(t, reviewAt, reviewAt + 0.4)
  return (
    <>
      <div
        className="cm-review"
        style={{
          opacity: extent,
          transform: 'translateX(' + (1 - extent) * 224 + 'px)',
        }}
      >
        <div className="cm-review-top">
          <span>
            <IconPencil size={26} />
            Outreach draft
          </span>
          <span>1 of 4</span>
        </div>
        <div className="cm-review-to">
          To <strong>{p.handle}</strong>
        </div>
        <div className="cm-review-body">{p.draft}</div>
        <div className="cm-review-action">
          <span
            className="cm-approve"
            style={{
              color: approved ? '#195032' : '#fbfbfb',
              background: approved ? '#d7efda' : '#113330',
              transform: 'scale(' + (1 - 0.032 * Math.sin(Math.PI * accepted)) + ')',
            }}
          >
            {approved ? <IconCircleCheckFilled size={33} /> : <IconCheck size={31} stroke={2} />}
            {approved ? 'Approved' : 'Approve draft'}
          </span>
          <span className="cm-edit">
            {approved ? 'Next draft' : 'Edit'} {approved && <IconArrowRight size={27} />}
          </span>
        </div>
        <div className="cm-not-sent">
          <IconLock size={24} stroke={1.65} />
          {approved
            ? 'Still unsent. Three drafts left to review.'
            : 'Only you can send this message.'}
        </div>
      </div>
      <OwnerCursor
        t={t}
        start={24.18}
        end={28.63}
        clicks={[reviewAt]}
        track={[
          [24.18, 1655, 617],
          [24.38, 1655, 617],
          [25.32, 1169, 620],
          [25.49, 1169, 620],
          [26.2, 1012, 708],
          [26.71, 1012, 708],
          [27.59, 1342, 747],
          [28.7, 1342, 747],
        ]}
      />
    </>
  )
}

export function Outreach({ t }) {
  const drafted = transition(t, 14.22, 15.58)
  const review = transition(t, 22.15, 23.54)
  const enter = out(t, 7.19, 7.94)
  const exit = ramp(t, 28.48, 28.98)
  const chosen = profiles.filter((_, i) => t >= matchTime(i)).length
  const complete = profiles.filter((_, i) => t >= draftDone(i)).length
  const headline =
    review >= 0.5
      ? 'You decide what goes out.'
      : drafted >= 0.5
        ? 'A different pitch for each creator.'
        : 'Four scouts search at once.'
  const visible = 1 - Math.max(Math.sin(drafted * Math.PI), Math.sin(review * Math.PI))
  const focus = ramp(t, 17.08, 18.96) * (1 - ramp(t, 20.55, 22.03))
  const arrival = 1 - out(t, 7.29, 9.05)
  const pull = 1 + 0.055 * review * ramp(t, 23.5, 26.2)
  const aim = 1 + 0.082 * arrival + 0.044 * focus + 0.08 * exit
  return (
    <div className="cm-scene cm-outreach" style={{ opacity: enter * (1 - exit) }}>
      <div className="cm-grain-grid" style={{ opacity: 0.85 - 0.5 * review }} />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: 'scale(' + aim * pull + ')',
          transformOrigin: '50% 56%',
        }}
      >
        <div
          className="cm-outreach-head"
          style={{
            opacity: visible,
            transform:
              'translate(' +
              mix(0, 90, review) +
              'px,' +
              (28 * (1 - visible) + 28 * (1 - enter)) +
              'px)',
          }}
        >
          <div className="cm-heading">{headline}</div>
          {review < 0.5 && (
            <div className="cm-tally">
              <div className="cm-tally-rail">
                {profiles.map((p, i) => (
                  <span
                    key={i}
                    style={{
                      background:
                        t >= (drafted >= 0.5 ? draftDone(i) : matchTime(i))
                          ? colors[i].soft
                          : undefined,
                    }}
                  />
                ))}
              </div>
              {drafted >= 0.5 ? complete + ' of 4 drafts ready' : chosen + ' of 4 shortlisted'}
            </div>
          )}
        </div>
        {profiles.map((p, i) => (
          <Prospect key={p.code} i={i} p={p} t={t} draft={drafted} review={review} />
        ))}
        {t < 22.75 && <LiveSwarm t={t} agents={scouts} />}
        {t > 22.48 && <ActorReview t={t} />}
      </div>
      <div
        className="cm-outreach-footer"
        style={{ opacity: ramp(t, 7.57, 8.2) * visible * (1 - review) }}
      >
        <span>
          <IconShoppingBag size={22} stroke={1.6} />
          {drafted < 0.5 ? 'Past winners and competitor mentions' : 'No messages sent'}
        </span>
        <span>
          Creator Scout <i /> Liveswarm
        </span>
      </div>
    </div>
  )
}
