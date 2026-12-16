import { heldBox, heldId, rateById, round } from '../model.js'
import { progress, smooth } from '../studio/story.js'
import { defaults, shapeText } from './present.js'

// One working copy for the Overview and Box finder routes. Only the identifier
// is stored: a change to the order in Review must immediately be visible here.
export function makeDesk(seed = {}) {
  const { settings, order, tab } = seed
  const values = { ...defaults, ...settings }
  if (order) {
    values.qty = order.qty
    values.dest = order.dest
  }
  return {
    settings: values,
    orderId: order?.id ?? (settings ? null : heldId),
    mine: null,
    chosenId: null,
    by: 'total',
    pickRate: null,
    view: tab ?? (values.qty === 1 && values.mode === 'exact' ? 'rates' : 'boxes'),
  }
}

// A quote on another carton, another lane or another weight is never a new
// shipping authorization. Keep the reserved package and the what-if separate.
export function isReserved(order, settings, plan, service) {
  return Boolean(
    order?.id === heldId &&
    !order.fba &&
    Object.keys(defaults).every((k) => settings[k] === defaults[k]) &&
    plan?.cartons.length === 1 &&
    plan.cartons[0].id === heldBox.id &&
    service?.eligible &&
    service.quote === rateById(service.index)?.quote,
  )
}

// Only a total for the original two-pack and the winning service can be
// handed to Launch day. An active what-if must first be explicitly restored.
export function batchQuote(desk, plans, selected, service, count) {
  if (
    desk.mine ||
    desk.by !== 'total' ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    !Object.keys(defaults).every((key) => desk.settings[key] === defaults[key])
  )
    return null
  const stacked = plans[0]
  const baseline = plans.find((p) => shapeText(p) === 'End to end')
  if (
    !service?.eligible ||
    selected !== stacked ||
    service !== stacked?.rate ||
    shapeText(stacked) !== 'Stacked' ||
    baseline?.rate?.index !== service.index ||
    baseline.rate.days !== service.days ||
    baseline.total <= stacked.total
  )
    return null
  const saving = round(baseline.total - stacked.total)
  return {
    before: baseline.total,
    after: stacked.total,
    saving,
    total: round(count * saving),
  }
}

export const finishAt = 15
export const ratesAt = 9.4
export const pricedAt = 12.85
export const scanTimes = [0, 3.4, 5.48, 7.55]
export const revealAt = 7.78
const row = (i) => '.pf-choices .pf-rank[data-row="' + i + '"]'
const fields = ['.pf-pitem', '.pf-qty', '.pf-lane', '.pf-config']

// Rows stay in ascending price order. Scan from the most expensive visible
// plan to the cheapest. Use the same clock for the model, ink and cursors.
export function previewIndex(time, count) {
  if (time == null || time < 0 || time >= revealAt) return 0
  const slot = scanTimes.findLastIndex((at) => time >= at)
  return Math.max(0, Math.min(count, scanTimes.length) - 1 - slot)
}

function strokeStart(index, count, rates) {
  return rates ? pricedAt - index * 0.96 : scanTimes[count - index] - 1.24
}

export function strokeProgress(time, index, count, rates = false) {
  if (time == null || index < 1 || index >= count) return 0
  const start = strokeStart(index, count, rates)
  const p = progress(time, start, start + (rates ? 0.73 : 0.92))
  return 0.42 * p + 0.58 * smooth(p)
}

export function inspectors(count) {
  return ['Fit', 'Weight', 'Transit', 'Cost'].map((label, i) => {
    const check = 0.76 + i * 0.085
    const at = 1.69 + i * 0.075
    const target = i < count ? row(i) : fields[i]
    const turn = i === 0 ? revealAt : i < count ? strokeStart(i, count, false) : at
    return {
      label,
      index: i,
      start: 0.04 + 0.07 * i,
      end: i === 0 ? ratesAt + 0.34 : turn + 0.8,
      bend: [0.7, -0.65, 0.64, -0.8][i],
      clicks: [check, at, turn, ...(i === 0 ? [ratesAt] : [])],
      track: [
        [0, '.pf-run', 0.42, 0.52],
        [check - 0.1, fields[i], 0.65, 0.52],
        [check + 0.18, fields[i], 0.65, 0.52],
        [at, target, 0.43, 0.22],
        [Math.max(at, turn - 0.5), target, 0.43, 0.22],
        [turn, target, 0.53, 0.27],
        [turn + 0.77, target, 0.59, 0.28],
        ...(i === 0
          ? [
              [ratesAt - 0.11, '.pf-tab-rate', 0.55, 0.55],
              [ratesAt + 0.2, '.pf-tab-rate', 0.55, 0.55],
            ]
          : []),
      ],
    }
  })
}
