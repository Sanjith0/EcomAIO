import {
  best,
  boxes,
  heldId,
  initState,
  money,
  original,
  planFor,
  products,
  sampleRates,
  stats,
  todaysOrders,
  typical,
  videoStats,
} from '../model.js'
import { prospects } from '../prospects.js'

// The replay is an independent read-only scenario. A seek cannot approve a
// workspace decision, change a stored draft, or mutate the order ledger.
const initial = initState()
const held = todaysOrders(initial)
const approved = { ...initial, rate: best.index }
const released = todaysOrders(approved)
const winner = videoStats[0]
const topics = ['Trail lunches', 'Car camping', 'Camp cooking', 'Tent lighting']
const references = [
  'Like Maya Brooks',
  'Pine & Pass mention',
  'Like Lina Chen',
  'Timber Vale mention',
]
const tasks = ['Trail scout', 'Sleep scout', 'Camp chef', 'Night scout']
const order = held.find((o) => o.id === heldId)
const plan = planFor(released, approved)

export const story = {
  store: 'Ridgeline Supply',
  order,
  start: stats(held),
  rows: [held[5], held[3], held[1], order, held[4], held[6], held[7]],
  end: stats(released),
  plan,
  winner,
  box: boxes[2],
  saving: money(original.quote - best.quote),
  original,
  best,
  typical,
  rates: sampleRates,
  profiles: prospects.map((person, i) => ({
    ...person,
    productName: products[person.product].name,
    topic: topics[i],
    origin: references[i],
    task: tasks[i],
  })),
}

export const duration = 54
export const chapters = [
  {
    start: 0,
    name: 'Winning video',
    image: './studio/maya.webp',
    title: 'One video. ' + winner.orders + ' orders.',
    description: 'Maya’s trail lunch video brought in ' + money(winner.gmv, 0) + ' in seven days.',
    action: 'See affiliate sales',
    page: 'growth',
    tab: 'affiliates',
  },
  {
    start: 7.5,
    name: 'Creator search',
    image: './studio/ben.webp',
    title: 'Four creators fit the brief.',
    description: 'Four scouts check past winners and competitor mentions for a match.',
    action: 'Explore matches',
    page: 'growth',
    tab: 'scout',
  },
  {
    start: 15,
    name: 'Outreach',
    image: './studio/nora.webp',
    title: 'Four drafts, ready for review.',
    description:
      'Each pitch starts with a detail from that creator’s video. You decide what to send.',
    action: 'Review drafts',
    page: 'growth',
    tab: 'scout',
  },
  {
    start: 29,
    name: 'Shipping review',
    image: './studio/carton.webp',
    title: 'Save ' + money(original.quote - best.quote) + ' on one label.',
    description: 'For three coolers, UPS Ground costs less and takes an extra business day.',
    action: 'Compare rates',
    page: 'shipping',
  },
  {
    start: 42,
    name: 'Load plan',
    image: './studio/load.webp',
    title: plan.count + ' parcels. Two trips.',
    description: 'The approved carton goes on the second trip. FBA orders stay out of the car.',
    action: 'Try the load planner',
    page: 'dispatch',
  },
]
export const chapterAt = (t) => chapters.findLastIndex((chapter) => chapter.start <= Math.max(t, 0))
export const clockText = (t) =>
  Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
export const clamp = (n, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const progress = (n, a, b) => clamp((n - a) / (b - a))
export const smooth = (x) => x * x * (3 - 2 * x)
export const ramp = (n, a, b) => smooth(progress(n, a, b))
export const out = (n, a, b) => 1 - (1 - progress(n, a, b)) ** 3
export const transition = (n, a, b) => {
  const t = progress(n, a, b)
  return t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2
}
export const mix = (from, to, k) => from + k * (to - from)
export const fly = (t, start, d = 0.62, y = 28) => {
  const k = out(t, start, start + d)
  return { opacity: k, transform: 'translateY(' + (1 - k) * y + 'px)' }
}
export const fade = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d))
export const trackLeft = (i) => 84 + 443 * i
export const scoutTime = (i) => 10.04 + [0.02, 0.74, 0.36, 1.11][i]
export const matchTime = (i) => 12.03 + [0, 0.72, 0.35, 1.02][i]
export const draftTime = (i) => 16.16 + i * 0.29
export const draftDone = (i) => draftTime(i) + story.profiles[i].draft.length / 24
export const reviewAt = 26.42
export const rateAt = 39.52
export const introClick = 7.03
export const marks = {
  clicks: [introClick, ...[0, 1, 2, 3].map(matchTime), reviewAt, rateAt],
  events: [0, 3.5, 7.5, 11.6, 14.9, 20, 23, 26, 29.1, 32.5, 36.5, 39.52, 42, 46, 49.2],
  types: story.profiles.map((p, i) => [p.code, draftTime(i), draftDone(i)]),
}
