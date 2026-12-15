import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpRight,
  IconChevronDown,
  IconChevronRight,
  IconMaximize,
  IconMinimize,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPlayerSkipBackFilled,
  IconPlayerSkipForwardFilled,
  IconRotateClockwise,
  IconVolume,
  IconVolumeOff,
  IconX,
} from '@tabler/icons-react'
import {
  audioUrl,
  clipUrl,
  PortraitDeck,
  Sample,
  ShopLabel,
  Signature,
  prepareMedia,
  useMediaFile,
} from './Media.jsx'
import { Stage } from './Stage.jsx'
import { chapters, clamp, clockText, duration, story } from './story.js'
import { money } from '../model.js'
import './theater.css'
import BoxFinder from '../packing/BoxFinder.jsx'
import { boxChapters } from './boxStory.js'

const picture = (name) => './studio/' + name + '.webp'
const stills = [
  ...chapters.map((ch) => ch.image),
  ...story.profiles.map((p) => picture(p.code)),
  ...[0, 1, 2, 3].flatMap((i) => ['./images/camp' + i + '.webp', './images/gear' + i + '.webp']),
]

function useScale(w, h) {
  const ref = useRef(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const node = ref.current
    function resize() {
      setScale(Math.min(node.clientWidth / w, node.clientHeight / h))
    }
    const obs = new ResizeObserver(resize)
    obs.observe(node)
    resize()
    return () => obs.disconnect()
  }, [w, h])
  return [ref, scale]
}
function SwitchWorkspace({ onClick, back }) {
  return (
    <button className="cm-to-work" onClick={onClick}>
      <span>{back ? 'Back to workspace' : 'Open workspace'}</span>
      <span>Workspace</span>
      <IconArrowUpRight size={18} stroke={1.8} />
    </button>
  )
}
function ChapterList({ active, jump, scenes = chapters }) {
  return (
    <nav aria-label="Demo chapters" className="cm-chapters">
      {scenes.map((ch, index) => (
        <button
          key={ch.name}
          className="cm-chapter"
          aria-current={active === index ? 'step' : undefined}
          onClick={() => jump(ch.start)}
        >
          <span className="cm-chapter-img">
            <img src={ch.image} alt="" />
            <span>
              <IconPlayerPlayFilled size={15} />
            </span>
          </span>
          <span className="cm-chapter-label">
            <b>{ch.name}</b>
            <small>{clockText(ch.start)}</small>
          </span>
          <IconChevronRight className="cm-advance" size={19} stroke={1.6} />
        </button>
      ))}
    </nav>
  )
}

function CoverReel({ paused }) {
  const [ref, scale] = useScale(905, 902)
  const [time, setTime] = useState(0)
  useEffect(() => {
    if (paused) return
    let id
    const start = performance.now() - time * 1000
    function play(now) {
      setTime(((now - start) / 1000) % 8)
      id = requestAnimationFrame(play)
    }
    id = requestAnimationFrame(play)
    return () => cancelAnimationFrame(id)
  }, [paused])
  return (
    <div ref={ref} className="cm-cover-art" aria-hidden="true">
      <div
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%) scale(' + scale + ')',
        }}
      >
        <PortraitDeck t={time} playing={!paused} loop />
      </div>
    </div>
  )
}

function Cover({ play, onEnter, back }) {
  const [paused, pause] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const w = story.winner
  useEffect(() => {
    const key = (e) => {
      if (e.code === 'Space' && !e.target.closest('button,input')) {
        e.preventDefault()
        play(0)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  return (
    <div className="cm-theater cm-cover">
      <div className="cm-background" aria-hidden="true" />
      <header className="cm-studio-head">
        <Signature />
        <div className="cm-head-tools">
          <Sample />
          <SwitchWorkspace onClick={() => onEnter()} back={back} />
        </div>
      </header>
      <main className="cm-cover-main">
        <div className="cm-hero-copy">
          <ShopLabel />
          <h1>
            One video.
            <br />
            <span>{w.orders} orders.</span>
          </h1>
          <p>
            Maya’s trail lunch video drove <strong>{money(w.gmv, 0)} in sales.</strong> Watch four
            scouts find the next creators to pitch.
          </p>
          <div className="cm-cover-actions">
            <button className="cm-play-hero" onClick={() => play(0)}>
              <IconPlayerPlayFilled size={18} /> Play demo <span>{clockText(duration)}</span>
            </button>
            <button className="cm-scout-shortcut" onClick={() => onEnter(chapters[2])}>
              Try Creator Scout <IconArrowRight size={20} stroke={1.8} />
            </button>
          </div>
        </div>
        <CoverReel paused={paused} />
        <button
          className="cm-loop-toggle"
          aria-label={paused ? 'Play background clip' : 'Pause background clip'}
          title={paused ? 'Play background clip' : 'Pause background clip'}
          onClick={() => pause(!paused)}
        >
          {paused ? <IconPlayerPlayFilled size={14} /> : <IconPlayerPauseFilled size={14} />}
        </button>
      </main>
      <div className="cm-cover-nav">
        <ChapterList jump={play} />
      </div>
    </div>
  )
}

function SceneView({ time, playing, toggle, full, shipping }) {
  const [ref, scale] = useScale(1920, 1080)
  return (
    <div ref={ref} className="cm-screen">
      <div
        className="cm-stage-scale"
        style={{ transform: 'translate(-50%, -50%) scale(' + scale + ')' }}
      >
        <Stage time={time} playing={playing} film={full} shipping={shipping} />
      </div>
      <button
        className="cm-screen-hit"
        title={playing ? 'Pause' : 'Play'}
        onClick={toggle}
        tabIndex={-1}
        aria-label={playing ? 'Pause current scene' : 'Play current scene'}
      />
    </div>
  )
}

function Tool({ label, icon: Icon, action, enabled = true, className = '', size = 20, ...extra }) {
  return (
    <button
      className={'cm-tool ' + className}
      disabled={!enabled}
      aria-label={label}
      title={label}
      onClick={action}
      {...extra}
    >
      <Icon size={size} stroke={1.75} />
    </button>
  )
}

function Player({ start, home, onEnter, back, shipping, scenes, soundtrack }) {
  const chapters = scenes
  const chapterAt = (t) => scenes.findLastIndex((c) => t >= c.start)
  const box = useRef(null)
  const audio = useRef(null)
  const [muted, setMuted] = useState(false)
  const [playing, setPlaying] = useState(true)
  const [time, setTime] = useState(start)
  const [showList, list] = useState(false)
  const [full, setFull] = useState(false)
  const [quiet, setQuiet] = useState(false)
  const track = useMediaFile(soundtrack, 'audio/mp4')
  const [badTrack, setBadTrack] = useState(false)
  const available = Boolean(track) && !badTrack
  const stamp = useRef(start)
  const epoch = useRef(performance.now() - start * 1000)
  const hide = useRef(null)
  const returnAfterScrub = useRef(false)
  const chapter = chapterAt(time)
  const finished = time >= duration
  const selected = chapters[chapter]

  function reveal() {
    clearTimeout(hide.current)
    setQuiet(false)
    hide.current = setTimeout(() => setQuiet(true), 2200)
  }
  function seek(value) {
    const t = clamp(value, 0, duration)
    epoch.current = performance.now() - t * 1000
    stamp.current = t
    setTime(t)
    if (audio.current && available) audio.current.currentTime = t
    if (t === duration) setPlaying(false)
  }
  function toggle() {
    list(false)
    if (stamp.current >= duration) seek(0)
    setPlaying((on) => !on)
    reveal()
  }
  function jump(t) {
    list(false)
    seek(t)
    setPlaying(true)
    reveal()
  }
  function next(dir) {
    const i = chapterAt(stamp.current)
    if (dir < 0 && (i === 0 || stamp.current - chapters[i].start > 2.6))
      return jump(chapters[i].start)
    if (dir === 1 && i === chapters.length - 1) return seek(duration)
    jump(chapters[clamp(i + dir, 0, chapters.length - 1)].start)
  }
  async function wide() {
    if (full) {
      if (document.fullscreenElement) await document.exitFullscreen()?.catch(() => {})
      setFull(false)
    } else {
      // Hosted iframes sometimes disallow native Fullscreen. Still offer a
      // dedicated, edge-to-edge viewer there, including a rotated mobile view.
      setFull(true)
      if (document.fullscreenEnabled && box.current?.requestFullscreen)
        await box.current.requestFullscreen().catch(() => {})
    }
    list(false)
    reveal()
  }
  function leave(fn) {
    if (document.fullscreenElement) document.exitFullscreen()?.catch(() => {})
    fn()
  }
  useEffect(() => {
    const change = () => setFull(Boolean(document.fullscreenElement))
    const visible = () => {
      if (document.hidden) setPlaying(false)
    }
    document.addEventListener('fullscreenchange', change)
    document.addEventListener('visibilitychange', visible)
    reveal()
    return () => {
      clearTimeout(hide.current)
      document.removeEventListener('fullscreenchange', change)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [])
  useEffect(() => {
    const song = audio.current
    if (!playing) {
      song?.pause()
      if (song && available) song.currentTime = stamp.current
      return
    }
    let id
    epoch.current = performance.now() - stamp.current * 1000
    if (song && available) {
      song.currentTime = stamp.current
      song.play()?.catch((e) => {
        if (e.name === 'NotAllowedError') setMuted(true)
      })
    }
    function frame(now) {
      const t = clamp((now - epoch.current) / 1000, 0, duration)
      if (
        song &&
        available &&
        !song.paused &&
        !song.seeking &&
        song.readyState >= 3 &&
        song.seekable.length &&
        Math.abs(song.currentTime - t) > 0.14
      )
        song.currentTime = t
      stamp.current = t
      setTime(t)
      if (t >= duration) setPlaying(false)
      else id = requestAnimationFrame(frame)
    }
    id = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(id)
      song?.pause()
    }
  }, [playing, available])
  useEffect(() => {
    function keys(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.target.tagName === 'INPUT' && e.key !== 'Escape') return
      if (e.code === 'Space' && e.target.closest('button')) return
      if (e.key === 'Escape') {
        if (showList) list(false)
        else if (full) wide()
        else home()
      } else if (e.code === 'Space' || e.code === 'KeyK') toggle()
      else if (e.key === 'ArrowLeft') seek(stamp.current - 5)
      else if (e.key === 'ArrowRight') seek(stamp.current + 5)
      else if (e.code === 'KeyF') wide()
      else if (e.code === 'KeyM') setMuted((v) => !v)
      else return
      reveal()
      e.preventDefault()
    }
    document.addEventListener('keydown', keys)
    return () => document.removeEventListener('keydown', keys)
  }, [full, showList, available])
  const action = () => leave(() => onEnter(selected))
  return (
    <div
      ref={box}
      className={
        'cm-theater cm-player' +
        (full ? ' cm-wide' : '') +
        (full && playing && quiet && !showList ? ' cm-quiet' : '')
      }
      onPointerMove={reveal}
      onPointerDown={reveal}
      onFocus={reveal}
    >
      {available && (
        <audio
          ref={audio}
          preload="auto"
          muted={muted}
          src={track}
          onError={() => setBadTrack(true)}
        />
      )}
      <div className="cm-player-inner">
        <header className="cm-studio-head">
          <div className="cm-head-left">
            <Tool label="Back to demo home" icon={IconArrowLeft} action={() => leave(home)} />
            <Signature />
          </div>
          <div className="cm-head-tools">
            <Sample />
            <SwitchWorkspace onClick={() => leave(() => onEnter())} back={back} />
          </div>
        </header>
        <h1 className="sr-only">Commerce Manager demo</h1>
        <SceneView time={time} playing={playing} toggle={toggle} full={full} shipping={shipping} />
        <div className="cm-portrait-notes">
          <p>
            {selected.name}{' '}
            <span>
              {chapter + 1} / {chapters.length}
            </span>
          </p>
          <h2>{finished ? 'From first click to final drop-off.' : selected.title}</h2>
          <div>
            {finished
              ? 'Explore the sample store and make your own decisions.'
              : selected.description}
          </div>
          <button onClick={action}>
            {selected.action}
            <IconArrowUpRight size={19} />
          </button>
        </div>
        {showList && (
          <>
            <button
              className="cm-close-chapters"
              onClick={() => list(false)}
              aria-label="Close chapter menu"
            />
            <div className="cm-chapters-pop">
              <div>
                Jump to a scene
                <Tool label="Close chapters" icon={IconX} action={() => list(false)} />
              </div>
              <ChapterList jump={jump} active={chapter} scenes={scenes} />
            </div>
          </>
        )}
        <footer className="cm-player-bar">
          <div className="cm-seek">
            <div className="cm-seek-track">
              <div style={{ width: (100 * time) / duration + '%' }} />
              {chapters.slice(1).map((ch) => (
                <i key={ch.name} style={{ left: (ch.start / duration) * 100 + '%' }} />
              ))}
            </div>
            <input
              aria-label="Demo position"
              type="range"
              min="0"
              max={duration}
              step=".05"
              value={time}
              aria-valuetext={clockText(time) + ' of ' + clockText(duration)}
              onPointerDown={(e) => {
                returnAfterScrub.current = playing
                setPlaying(false)
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerUp={() => {
                if (returnAfterScrub.current && stamp.current < duration) setPlaying(true)
                returnAfterScrub.current = false
              }}
              onPointerCancel={() => {
                returnAfterScrub.current = false
              }}
              onChange={(e) => seek(+e.target.value)}
            />
          </div>
          <div className="cm-transport">
            <Tool
              label={finished ? 'Replay demo' : playing ? 'Pause demo' : 'Play demo'}
              className="cm-toggle-play"
              icon={
                finished
                  ? IconRotateClockwise
                  : playing
                    ? IconPlayerPauseFilled
                    : IconPlayerPlayFilled
              }
              action={toggle}
              size={20}
            />
            <Tool
              label="Previous chapter"
              icon={IconPlayerSkipBackFilled}
              action={() => next(-1)}
              size={15}
            />
            <Tool
              label={chapter === chapters.length - 1 ? 'End of demo' : 'Next chapter'}
              icon={IconPlayerSkipForwardFilled}
              action={() => next(1)}
              enabled={!finished}
              size={15}
            />
            <span className="cm-playing-time">
              {clockText(time)} <span>/ {clockText(duration)}</span>
            </span>
            <button
              className="cm-chapter-switch"
              aria-expanded={showList}
              aria-label="Choose chapter"
              onClick={() => {
                list((v) => !v)
                setPlaying(false)
              }}
            >
              <span>{selected.name}</span>
              <span>Scenes</span>
              <IconChevronDown size={17} />
            </button>
            <div className="cm-toolbar-end">
              <button className="cm-step-into" onClick={action}>
                {selected.action}
                <IconArrowUpRight size={17} />
              </button>
              {available && (
                <Tool
                  label={muted ? 'Unmute' : 'Mute'}
                  action={() => {
                    setMuted(!muted)
                    if (muted && playing && audio.current?.paused) {
                      audio.current.currentTime = stamp.current
                      audio.current.play()?.catch(() => setMuted(true))
                    }
                  }}
                  icon={muted ? IconVolumeOff : IconVolume}
                />
              )}
              <Tool
                label={full ? 'Exit full screen' : 'Full screen'}
                icon={full ? IconMinimize : IconMaximize}
                action={wide}
              />
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
export default function Theater({ initial, onEnter }) {
  const [start, play] = useState(initial.start)
  const [seed, setSeed] = useState(initial.seed)
  const [version, bump] = useState(0)
  const savedOffset = useRef(0)
  const shipping = initial.program !== 'creators'
  const soundtrack = shipping ? import.meta.env.VITE_BOX_AUDIO : audioUrl
  const scenes = shipping ? boxChapters : chapters
  useEffect(() => {
    prepareMedia(soundtrack, 'audio/mp4')
    if (!shipping) prepareMedia(clipUrl, 'video/mp4')
    const assets = (shipping ? scenes.map((c) => c.image) : stills).map((src) => {
      const image = new Image()
      image.src = src
      return image
    })
    return () => {
      assets.length = 0
    }
  }, [])
  const home = () => {
    play(null)
    requestAnimationFrame(() => window.scrollTo(0, savedOffset.current))
  }
  const enter = (scene) => {
    if (scene?.page !== 'finder') return onEnter(scene)
    setSeed(scene)
    bump((v) => v + 1)
    savedOffset.current = 0
    home()
  }
  const launch = () => {
    savedOffset.current = window.scrollY
    window.scrollTo(0, 0)
    play(0)
  }
  if (!shipping && start == null) return <Cover play={play} onEnter={onEnter} back={initial.back} />
  return (
    <>
      {shipping && (initial.start == null || start == null) && (
        <div hidden={start != null}>
          <BoxFinder
            key={version}
            initial={seed}
            play={launch}
            onEnter={onEnter}
            back={initial.back}
          />
        </div>
      )}
      {start != null && (
        <Player
          start={start}
          home={home}
          onEnter={enter}
          back={initial.back}
          shipping={shipping}
          scenes={scenes}
          soundtrack={soundtrack}
        />
      )}
    </>
  )
}
