// This draft is independent of the order ledger, audience records and ad accounts.
export const arms = [
  { id: 'broad', name: 'Broad' },
  { id: 'buyer', name: 'Buyer lookalike' },
]

export function draftFor(value, defaults) {
  return {
    budget: '',
    split: 50,
    creative: '',
    seed: 'unknown',
    broadSpend: '',
    broadOrders: '',
    buyerSpend: '',
    buyerOrders: '',
    ...defaults,
    ...value,
  }
}

const moneyFormat = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const usd = (cents) => moneyFormat.format(cents / 100)

// Keep all monetary calculations in cents. Empty fields aren't observations.
function cents(input) {
  const raw = String(input).trim()
  if (!/^(?:\d{1,8}(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw)) return null
  return Math.round(Number(raw) * 100)
}

export function allocation({ budget, split }) {
  const total = cents(budget)
  if (!total || !Number.isInteger(split) || split < 10 || split > 90) return null
  const broad = Math.round((total * split) / 100)
  if (!broad || broad === total) return null
  return { broad, buyer: total - broad }
}

export function outcome(draft, id) {
  const rawSpend = draft[id + 'Spend']
  const rawOrders = draft[id + 'Orders']
  const spend = cents(rawSpend)
  const orders = /^\d{1,8}$/.test(String(rawOrders).trim()) ? Number(rawOrders) : null
  return {
    cost: spend && orders ? Math.round(spend / orders) : null,
    missingOrders: orders === 0,
    invalidSpend: rawSpend !== '' && !spend,
    invalidOrders: rawOrders !== '' && orders === null,
  }
}

export function comparison(draft) {
  const results = arms.map(({ id }) => outcome(draft, id))
  const [broad, buyer] = results.map((r) => r.cost)
  if (results.some((r) => r.invalidOrders || r.invalidSpend))
    return 'Use positive spend with up to two decimal places and whole first-order counts.'
  if (results.some((r) => r.missingOrders))
    return 'A group with zero first orders has no cost per first order. Wait for more orders before comparing.'
  if (broad === null || buyer === null)
    return 'Enter actual spend and first orders for both groups. Planned budgets are not results.'
  if (broad === buyer)
    return 'Both groups cost the same per first order to the nearest cent. Keep the split unchanged.'
  return (
    (broad < buyer ? 'Broad' : 'Buyer lookalike') +
    ' cost ' +
    usd(Math.abs(broad - buyer)) +
    ' less per first order. Repeat the comparison before changing the split.'
  )
}

export function readiness(draft) {
  if (cents(draft.budget) === null && draft.budget !== '')
    return 'Enter a USD budget of up to eight digits with no more than two decimal places.'
  if (!allocation(draft)) return 'Set a budget that gives both groups at least one cent.'
  if (!draft.creative.trim()) return 'Name one creative to use for both groups.'
  if (draft.seed === 'unavailable')
    return 'Leave the lookalike portion unspent until you have a permitted buyer seed.'
  if (draft.seed !== 'reviewed')
    return 'Check buyer permission and seed availability in the ad account before considering a lookalike test.'
  return 'Review audience overlap, seed eligibility and creative rights in the ad account. This draft cannot verify them.'
}
