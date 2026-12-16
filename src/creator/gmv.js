import { videoStats } from '../model.js'

// Sample rules, not platform thresholds. Orders and clicks use the existing
// affiliate ledger. Six-second views and the planned daily boost pool are
// separate fixtures; neither is another purchase or a historical ad charge.
export const gmvRules = Object.freeze({ clicks: 300, conversion: 0.06, hold: 0.2 })
const sixSecondViews = [15336, 2889, 8592, 4032]
const weights = [60, 60, 40, 40]

export function clipSignal({ clicks, conversion, hold }) {
  if (
    !Number.isInteger(clicks) ||
    clicks < gmvRules.clicks ||
    ![conversion, hold].every((x) => Number.isFinite(x) && x >= 0 && x <= 1)
  )
    return 'review'
  if (hold < gmvRules.hold) return 'retention'
  if (conversion < gmvRules.conversion) return 'conversion'
  return null
}

// Largest remainder in cents. Equal remainders follow the stable video order.
function allocate(total, shares) {
  if (!shares.length) return []
  const weight = shares.reduce((sum, share) => sum + share, 0)
  const amounts = shares.map((share) => Math.floor((total * share) / weight))
  const left = total - amounts.reduce((sum, amount) => sum + amount, 0)
  const rank = shares.map((share, i) => ({ i, remainder: (total * share) % weight }))
  rank.sort((a, b) => b.remainder - a.remainder || a.i - b.i)
  for (const { i } of rank.slice(0, left)) amounts[i]++
  return amounts
}

export function gmvReview({ kept = [], budget = 200 } = {}) {
  if (
    !Number.isFinite(budget) ||
    budget < 1 ||
    budget > 1000000 ||
    Math.round(budget * 100) / 100 !== budget
  )
    throw new RangeError(
      'Choose a daily budget from $1 to $1,000,000 with up to two decimal places.',
    )
  const prior = allocate(Math.round(budget * 100), weights)
  const ranked = videoStats
    .map((video) => {
      const viewsAtSix = sixSecondViews[video.id]
      const hold = viewsAtSix / video.views
      const reason = clipSignal({ ...video, hold })
      return {
        ...video,
        viewsAtSix,
        hold,
        reason: reason === 'review' ? null : reason,
        signal: reason,
      }
    })
    .sort((a, b) => b.conversion - a.conversion || b.orders - a.orders || a.id - b.id)
  const winners = ranked.filter((v) => !v.signal && !kept.includes(v.id)).map((v) => v.id)
  const excluded = winners.length
    ? ranked.filter((v) => v.reason && !kept.includes(v.id)).map((v) => v.id)
    : []
  const moved = excluded.reduce((sum, id) => sum + prior[id], 0)
  const extra = allocate(
    moved,
    winners.map((id) => weights[id]),
  )
  const rows = ranked.map(({ signal, ...item }) => {
    const { id } = item
    const before = prior[id]
    const delta = excluded.includes(id) ? -before : (extra[winners.indexOf(id)] ?? 0)
    let action = 'keep'
    if (signal === 'review' || (!winners.length && !kept.includes(id))) action = 'review'
    else if (excluded.includes(id)) action = 'exclude'
    else if (delta > 0) action = 'boost'
    return {
      ...item,
      before: before / 100,
      after: (before + delta) / 100,
      delta: delta / 100,
      action,
    }
  })
  return { rows, budget, moved: moved / 100, excluded, winners }
}
