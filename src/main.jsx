import React, { useMemo, useRef, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import {
  IconLayoutDashboard,
  IconBox,
  IconPackages,
  IconTruckDelivery,
  IconRoute,
  IconSettings,
  IconLayoutSidebarLeftCollapse,
  IconLayoutSidebarLeftExpand,
  IconUsers,
  IconChecks,
  IconMenu2,
  IconX,
  IconHelpCircle,
  IconChevronDown,
  IconCheck,
  IconRotate,
  IconCalendarEvent,
  IconClipboardList,
  IconChevronRight,
  IconSelector,
  IconCircleCheck,
  IconMessageCircle,
  IconInbox,
  IconInfoCircle,
  IconFlask,
  IconShoppingBag,
  IconChartLine,
  IconDeviceMobile,
  IconCalendar,
  IconBell,
  IconPlayerPlayFilled,
} from '@tabler/icons-react'
import './base.css'
import './dashboard.css'
import './operations.css'
import './dispatch.css'
import { Context, Modal, Brand, Pop, Option, I, imagePath, useShop } from './core.jsx'
import {
  initState,
  initialCart,
  purchase,
  planFor,
  todaysOrders,
  channels,
  names,
} from './model.js'
import Overview, { SpendExplanation } from './Overview.jsx'
import Orders, { OrderDetail } from './Orders.jsx'
import Supplies from './Supplies.jsx'
import Shipping from './Shipping.jsx'
import Dispatch, { VehicleSettings } from './Dispatch.jsx'
import Growth, { VideoReport } from './Growth.jsx'
import Approvals, { reviews, Decision } from './Review.jsx'
import { Guide, Reset, Ask } from './Guide.jsx'
import Theater from './studio/Theater.jsx'
import { Logo } from './studio/Media.jsx'
import { duration, clockText } from './studio/story.js'
import './adaptive.css'
import './studio/workspace.css'

const nav = [
  ['overview', 'Overview', IconLayoutDashboard, 'Store overview'],
  ['orders', 'Orders', IconShoppingBag, 'Orders'],
  ['approvals', 'Approvals', IconInbox, 'Approvals'],
  ['finder', 'Box finder', IconPackages, 'Box finder'],
  ['shipping', 'Shipping rates', IconTruckDelivery, 'Stock boxes & shipping rates'],
  ['supplies', 'Packing supplies', IconBox, 'Packing supplies'],
  ['dispatch', 'Dispatch planner', IconRoute, 'Dispatch planner'],
  ['growth', 'TikTok growth', IconChartLine, 'TikTok growth'],
]

function Sidebar({ collapsed, collapse, mobile }) {
  const { current, go, orders, open, pending, options, playDemo } = useShop()
  const selChannel = current === 'orders' ? options.channel : null
  const scout = current === 'growth' && options.tab === 'scout'
  return (
    <div className="side-wrap">
      <div className="side-top">
        {!collapsed && (
          <button
            className="workspace-home"
            onClick={() => go('overview')}
            aria-label="Store overview"
          >
            <Logo />
          </button>
        )}
        <button
          className="icon-button collapse-action"
          onClick={collapse}
          aria-label={mobile ? 'Close menu' : collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          <I
            as={
              mobile
                ? IconX
                : collapsed
                  ? IconLayoutSidebarLeftExpand
                  : IconLayoutSidebarLeftCollapse
            }
            size={20}
          />
        </button>
      </div>
      <button
        className="store-choice"
        aria-label="Ridgeline Supply store details"
        title="Demo store details"
        onClick={() => open('store')}
      >
        <img src={imagePath('store.webp')} alt="" width={32} height={32} />
        {!collapsed && (
          <>
            <span>
              <b>Ridgeline Supply</b>
              <small>Demo store</small>
            </span>
            <I as={IconChevronDown} size={16} />
          </>
        )}
      </button>
      <div className="side-scroll">
        <nav aria-label="Workspace">
          {nav.map(([key, label, icon]) => (
            <button
              key={key}
              className="side-link"
              title={collapsed ? label : undefined}
              aria-label={label}
              aria-current={key === current && !selChannel && !scout ? 'page' : undefined}
              onClick={() => go(key)}
            >
              <I as={icon} size={20} />
              {!collapsed && <span>{label}</span>}
              {key === 'approvals' && pending.length > 0 && (
                <span className="side-count">{pending.length}</span>
              )}
            </button>
          ))}
          <button
            className="side-link"
            title={collapsed ? 'Creator Scout' : undefined}
            aria-label="Creator Scout"
            aria-current={scout ? 'page' : undefined}
            onClick={() => go('growth', { tab: 'scout' })}
          >
            <I as={IconUsers} size={20} />
            {!collapsed && <span>Creator Scout</span>}
          </button>
        </nav>
        <div className="channels">
          {!collapsed && <p>Sales channels</p>}
          {channels.map((ch) => (
            <button
              className="side-link"
              key={ch}
              aria-label={names[ch] + ' orders'}
              title={names[ch] + ' orders'}
              onClick={() => go('orders', { channel: ch })}
              aria-current={ch === selChannel ? 'page' : undefined}
            >
              <Brand name={ch} size={20} />
              {!collapsed && (
                <>
                  <span>{names[ch]}</span>
                  <span className="side-total">
                    {orders.filter((o) => o.channel === ch).length}
                  </span>
                </>
              )}
            </button>
          ))}
        </div>
      </div>
      <div className="side-foot">
        <button
          className="side-link side-watch"
          title="Watch demo"
          aria-label="Watch demo"
          onClick={() => playDemo()}
        >
          <I as={IconPlayerPlayFilled} size={17} />
          {!collapsed && (
            <>
              <span>Watch demo</span>
              <small>{clockText(duration)}</small>
            </>
          )}
        </button>
        <button
          className="side-link"
          title="Demo guide"
          aria-label="Demo guide"
          onClick={() => open('guide')}
        >
          <I as={IconHelpCircle} size={20} />
          {!collapsed && <span>Demo guide</span>}
        </button>
        <button
          className="side-link"
          title="Reset demo"
          aria-label="Reset demo"
          onClick={() => open('reset')}
        >
          <I as={IconRotate} size={20} />
          {!collapsed && <span>Reset demo</span>}
        </button>
      </div>
    </div>
  )
}

function Header({ menu }) {
  const { current, open, range, setRange } = useShop()
  const title = nav.find((x) => x[0] === current)[3]
  const titles = { 1: 'Today, Dec 15', 7: 'Last 7 days', 30: 'Last 30 days' }
  return (
    <header className="page-header">
      <div className="heading">
        <button className="icon-button menu-trigger" onClick={menu} aria-label="Open navigation">
          <I as={IconMenu2} size={22} />
        </button>
        <h1>{title}</h1>
        <button
          className="demo-tag"
          onClick={() => open('guide')}
          aria-label="Demo data and walkthrough"
        >
          <I as={IconFlask} size={15} />
          <span className="mini-brand">Perplexity · </span>Demo data
        </button>
      </div>
      <div className="header-actions">
        {current === 'overview' && (
          <Pop
            label="Summary period"
            ariaLabel={'Summary period, ' + titles[range]}
            className="date-pop"
            trigger={
              <>
                <I as={IconCalendarEvent} size={18} />
                <span className="date-full">{titles[range]}</span>
                <span className="date-short">{range === 1 ? 'Dec 15' : range + ' days'}</span>
                <I as={IconChevronDown} size={15} />
              </>
            }
          >
            {[1, 7, 30].map((n) => (
              <Option key={n} active={range === n} onClick={() => setRange(n)}>
                {titles[n]}
              </Option>
            ))}
          </Pop>
        )}
        {current === 'approvals' && (
          <button className="btn ghost help-btn" onClick={() => open('guide')}>
            <I as={IconInfoCircle} size={17} /> Demo guide
          </button>
        )}
        <button className="btn ask-btn" onClick={() => open('ask')} aria-label="Ask Perplexity">
          <I as={IconMessageCircle} size={19} />
          <span>Ask Perplexity</span>
        </button>
      </div>
    </header>
  )
}

function Page() {
  const { current, options, open, s, change, toast, growthTab } = useShop()
  switch (current) {
    case 'orders':
      return <Orders options={options} />
    case 'approvals':
      return <Approvals />
    case 'shipping':
      return <Shipping options={options} />
    case 'supplies':
      return <Supplies />
    case 'dispatch':
      return <Dispatch options={options} />
    case 'growth':
      return (
        <Growth
          incentive={s.incentive}
          onReview={() => open('review', 'incentive')}
          saved={s.growth}
          onSave={(growth) => change({ growth })}
          toast={toast}
          tab={options.tab || 'affiliates'}
          setTab={growthTab}
        />
      )
    default:
      return <Overview />
  }
}
function Overlay({ data }) {
  const { close, requests } = useShop()
  const { kind, id, extra } = data
  const types = {
    order: ['Order #' + id, <OrderDetail id={id} />],
    video: [
      extra != null ? 'Campaign details' : 'Affiliate video',
      <VideoReport id={id} adDay={extra} />,
    ],
    review: [requests[id]?.heading, <Decision id={id} initialRate={extra} />],
    phone: [requests[id]?.heading, <Decision id={id} startPhone />],
    guide: ['Demo guide', <Guide />],
    store: ['Store details', <Guide source />],
    ask: ['Ask Perplexity', <Ask />],
    reset: ['Reset demo?', <Reset />],
    vehicle: ['Vehicle settings', <VehicleSettings />],
    spend: ['Shipping spend', <SpendExplanation />],
  }
  const [title, body] = types[kind]
  return (
    <Modal
      title={title}
      onClose={() => close()}
      kind={kind === 'reset' ? 'centered' : 'drawer'}
      wide={kind === 'review' || kind === 'phone'}
    >
      {body}
    </Modal>
  )
}

function App() {
  const [s, set] = useState(initState)
  const [studio, setStudio] = useState({ start: null, back: false })
  const [page, setPage] = useState({ current: 'overview', options: {}, epoch: 0 })
  const [range, setRange] = useState(1)
  const [dialog, show] = useState(null)
  const [collapsed, collapse] = useState(false)
  const [mobile, menu] = useState(false)
  const [notice, pop] = useState('')
  const mobileRef = useRef(null),
    timeout = useRef(null)
  const orders = useMemo(() => todaysOrders(s), [s.rate, s.packed])
  const cart = s.cart || initialCart
  const po = useMemo(() => purchase(cart), [cart])
  const plan = useMemo(() => planFor(orders, s), [orders, s.bay, s.pace, s.staff, s.shift])
  const requests = reviews(s, po)
  const allRequests = Object.values(requests).filter((r) => r.key !== 'po' || po.lines.length)
  const pending = allRequests.filter((r) => !r.status)
  useEffect(() => {
    if (mobile) {
      mobileRef.current?.showModal()
      document.body.style.overflow = 'hidden'
      return () => {
        mobileRef.current?.close()
        document.body.style.overflow = ''
      }
    }
  }, [mobile])
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 961px)')
    const onChange = () => {
      if (mq.matches) menu(false)
    }
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  function toast(msg) {
    clearTimeout(timeout.current)
    pop(msg)
    timeout.current = setTimeout(() => pop(''), 3900)
  }
  function open(kind, id, extra) {
    menu(false)
    pop('')
    show({ kind, id, extra })
  }
  function close(msg) {
    show(null)
    if (msg) toast(msg)
  }
  function change(fields, msg) {
    set((old) => ({ ...old, ...fields }))
    if (msg) toast(msg)
  }
  function go(current, options = {}) {
    show(null)
    menu(false)
    pop('')
    if (current === 'finder') {
      setStudio({ start: null, back: true, seed: options, offset: window.scrollY })
      window.scrollTo(0, 0)
      return
    }
    setPage((p) => ({ current, options, epoch: p.epoch + 1 }))
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }
  // Returning from the film keeps the same workspace mounted, including
  // the active report, selected creator and any unfinished edits.
  function playDemo(start = 0, program = 'boxes') {
    show(null)
    menu(false)
    pop('')
    setStudio({ start, program, back: true, offset: window.scrollY })
    window.scrollTo(0, 0)
  }
  function enter(chapter) {
    setStudio(null)
    if (chapter) go(chapter.page, { tab: chapter.tab, fromStudio: true })
    else if (!studio.back) go('overview')
    else requestAnimationFrame(() => window.scrollTo(0, studio.offset))
  }
  function growthTab(tab) {
    setPage((p) => ({ ...p, options: { ...p.options, tab } }))
  }
  function orderChannel(channel) {
    setPage((p) => ({
      ...p,
      options: { ...p.options, channel: channel === 'All' ? null : channel },
    }))
  }
  function reset() {
    set(initState())
    go('overview')
    collapse(false)
    setRange(1)
    toast('Demo restored to its starting state')
  }
  return (
    <Context.Provider
      value={{
        ...page,
        range,
        setRange,
        orders,
        s,
        plan,
        go,
        playDemo,
        growthTab,
        orderChannel,
        change,
        open,
        close,
        toast,
        cart,
        po,
        requests,
        allRequests,
        pending,
        reset,
      }}
    >
      {studio && <Theater initial={studio} onEnter={enter} />}
      {(!studio || studio.back) && (
        <div className={'app' + (collapsed ? ' collapsed' : '')} hidden={Boolean(studio)}>
          <a className="skip" href="#main">
            Skip to content
          </a>
          <aside className="sidebar">
            <Sidebar collapsed={collapsed} collapse={() => collapse(!collapsed)} />
          </aside>
          {mobile && (
            <dialog
              ref={mobileRef}
              className="mobile-sidebar"
              aria-label="Navigation"
              onCancel={() => menu(false)}
              onClick={(e) => {
                if (e.target === e.currentTarget) menu(false)
              }}
            >
              <Sidebar mobile collapsed={false} collapse={() => menu(false)} />
            </dialog>
          )}
          <main id="main">
            <div className={'workspace page-' + page.current}>
              <Header menu={() => menu(true)} />
              <div className="workspace-body">
                <Page key={page.epoch} />
              </div>
            </div>
          </main>
          {dialog && (
            <Overlay key={[dialog.kind, dialog.id, dialog.extra].join(':')} data={dialog} />
          )}
          {notice && (
            <div className="toast" role="status">
              <I as={IconCircleCheck} size={20} />
              <span>{notice}</span>
              <button className="icon-button" onClick={() => pop('')} aria-label="Dismiss">
                <I as={IconX} size={16} />
              </button>
            </div>
          )}
        </div>
      )}
    </Context.Provider>
  )
}
createRoot(document.getElementById('root')).render(<App />)
