import { checkCarton, estimatePacking } from '../packing.js'
import { money, round, units } from '../model.js'

export const defaults = {
  qty: 2,
  lb: 3,
  dest: 0,
  pad: 0,
  days: 0,
  stack: true,
  mode: 'exact',
  stepped: false,
}
export const dims = (d) => d.join(' × ')
export const parcelText = (n) => (n === 1 ? '1 box' : n + ' boxes')
export const whole = (n) => n.toLocaleString('en-US')
export const transit = (r) => (r.days === 1 ? '1 business day' : r.days + ' business days')
export const label = (r) => r.carrier + ' ' + r.service
export const keyOf = (box) => box.inside.join('x')

// Compare like for like: all services use the same carton(s), so the
// difference in total cost is exactly the difference in postage.
export function rateNote(plan, service) {
  const best = plan.rate
  if (!best || !service.eligible) return 'Misses the delivery limit'
  const extra = round(service.quote - best.quote)
  if (extra === 0)
    return (
      money(service.quote) +
      ' postage + ' +
      money(plan.materials) +
      (plan.cartons.length === 1 ? ' carton' : ' cartons')
    )
  const difference = service.days - best.days
  const duration = Math.abs(difference) === 1 ? 'one day' : units(Math.abs(difference), 'day')
  const reason =
    difference === 0
      ? ' for the same delivery time'
      : difference > 0
        ? ' and ' + duration + ' slower'
        : ' to arrive ' + duration + ' earlier'
  return money(extra) + ' more' + reason
}

// A guided demo answer, not free-form order intake. Strip dimension triples
// before looking for a count so "15 × 12 × 10" never becomes 12 units.
export function packingQuestion(text) {
  const words = [
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
  ]
  const q = text
    .toLowerCase()
    .replace(/\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?\s*[x×]\s*\d+(?:\.\d+)?/g, ' ')
    .replace(/\b[a-z]+\b/g, (word) =>
      words.includes(word) ? String(words.indexOf(word) + 1) : word,
    )
  const count =
    q.match(/(-?\d+(?:\.\d+)?)\s*(?:items?|units?|coolers?|products?)\b/)?.[1] ??
    q.match(/\b(?:qty|quantity)(?:\s+of)?\s*[:=]?\s*(-?\d+(?:\.\d+)?)/)?.[1] ??
    q.match(/-?\d+(?:\.\d+)?\b/)?.[0]
  const qty = Number(count ?? 3)
  if (!Number.isInteger(qty) || qty < 1 || qty > 12) return null
  return { qty, mode: /\b(stock|uline)\b/.test(q) ? 'stock' : 'exact' }
}

// A personal size is an additional candidate, not an inventory edit.
// Avoid counting the same physical size twice if it is already listed.
export function compareSizes(settings, mine) {
  const result = estimatePacking(settings)
  if (!mine) return result
  const custom = checkCarton({ ...settings, inside: mine })
  if (!custom.fits) return { ...result, custom }
  const same = result.plans.find(
    (p) => p.cartons.length === 1 && keyOf(p.cartons[0]) === mine.join('x'),
  )
  const myPlan = same || custom.plan
  const plans = same
    ? result.plans
    : [...result.plans, myPlan].sort(
        (a, b) =>
          (a.total ?? Infinity) - (b.total ?? Infinity) ||
          (a.rate?.days ?? Infinity) - (b.rate?.days ?? Infinity) ||
          a.cartons.length - b.cartons.length,
      )
  return {
    ...result,
    plans,
    custom,
    myPlan,
    best: plans[0]?.rate ? plans[0] : null,
    singles: settings.qty === 1 && plans[0]?.rate ? plans[0] : result.singles,
  }
}

export function orderBy(plans, by) {
  return by === 'postage'
    ? [...plans].sort((a, b) => (a.postage ?? Infinity) - (b.postage ?? Infinity))
    : plans
}

export function shapeText(plan) {
  if (plan.cartons.length > 1) {
    if (plan.cartons.every((b) => b.units === 1)) return 'Separate boxes'
    return 'Split ' + plan.cartons.map((b) => b.units).join(' + ')
  }
  const b = plan.cartons[0]
  if (b.id.startsWith('custom:')) return 'Your box'
  if (b.id.startsWith('S-')) return b.id
  const [x, y, z] = b.grid
  if (b.units === 1) return 'Single item'
  if (z === b.units) return 'Stacked'
  if (y === b.units) return 'Side by side'
  if (x === b.units) return 'End to end'
  return z === 1 ? x + ' by ' + y + ' grid' : z + ' layers'
}

export function boxGroups(plan) {
  const boxes = new Map()
  for (const b of plan.cartons) {
    const key = b.id + '-' + b.units
    if (boxes.has(key)) boxes.get(key).count++
    else boxes.set(key, { count: 1, box: b })
  }
  return Array.from(boxes.values())
}

export const shortSize = (p) =>
  boxGroups(p)
    .map(
      ({ count, box }) =>
        (count > 1 ? count + ' × (' : '') + dims(box.inside) + (count > 1 ? ')' : ''),
    )
    .join(' + ')

export function comparisonText(total, singles, best, n, metric) {
  if (total == null) return 'No service meets this delivery limit.'
  const term = metric === 'postage' ? 'Postage' : 'Total'
  if (best != null && total > best)
    return money(round(total - best)) + ' above the lowest ' + term.toLowerCase() + '.'
  if (n === 1) return term + ' for one parcel, based on sample rates.'
  if (!singles?.rate) return 'No separate-box estimate with these settings.'
  const difference = round(singles[metric] - total)
  return difference > 0
    ? 'Save ' + money(difference) + ' vs. ' + money(singles[metric]) + ' shipped separately.'
    : 'Separate boxes match the lowest ' + term.toLowerCase() + '.'
}
