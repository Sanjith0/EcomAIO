import { heldBox, heldId, rateById } from '../model.js'
import { defaults } from './present.js'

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

export const finishAt = 15
export const ratesAt = 9.4
export const pricedAt = 12.85
export const scanTimes = [0, 2.36, 4.13, 5.94]
const row = (i) => '.pf-choices .pf-rank[data-row="' + i + '"]'
const fields = ['.pf-pitem', '.pf-qty', '.pf-lane', '.pf-config']

// DOM targets and the selected preview advance together. Slots are the
// actual price-ranked plans, not a hardcoded list of sizes or carriers.
export function inspectors(count) {
  return ['Fit', 'Weight', 'Transit', 'Cost'].map((label, i) => {
    const check = 1 + i * 0.13,
      at = 2.25 + i * 0.24,
      col = row(i % count)
    const price = 6.6 + i * 0.21,
      quote = 10.1 + 0.19 * i
    return {
      label,
      index: i,
      start: 0.04 + 0.09 * i,
      end: i === 0 ? 14.9 : 13.41 + i * 0.17,
      bend: [0.7, -0.65, 0.64, -0.8][i],
      clicks: [check, at, price, quote, 12.08 + i * 0.16, ...(i === 0 ? [9.38, 13.92] : [])],
      track: [
        [0, '.pf-run', 0.42, 0.52],
        [check - 0.1, fields[i], 0.65, 0.52],
        [check + 0.24, fields[i], 0.65, 0.52],
        [at, col, 0.09, 0.48],
        [at + 0.37, col, 0.09, 0.48],
        [3.83 + i * 0.24, col, 0.36, 0.28],
        [4.32 + i * 0.19, col, 0.36, 0.28],
        [5.44 + i * 0.18, col, 0.51, 0.53],
        [price, col, 0.73, 0.54],
        [price + 0.22, col, 0.73, 0.54],
        [7.95 + i * 0.14, col, 0.89, 0.38],
        [8.68, col, 0.89, 0.38],
        [9.32, i === 0 ? '.pf-tab-rate' : col, i === 0 ? 0.52 : 0.29, 0.55],
        [9.49, i === 0 ? '.pf-tab-rate' : row(i), i === 0 ? 0.52 : 0.29, 0.55],
        [quote, row(i), 0.1, 0.41],
        [quote + 0.25, row(i), 0.1, 0.41],
        [11.49 + i * 0.14, row(i), 0.53, 0.36],
        [12.08 + i * 0.16, row(i), 0.72, 0.57],
        [12.84 + i * 0.14, row(i), 0.89, 0.46],
        [13.18 + i * 0.14, row(i), 0.89, 0.46],
        ...(i === 0
          ? [
              [13.92, '.pf-summary', 0.13, 0.61],
              [14.6, '.pf-summary', 0.14, 0.6],
            ]
          : []),
      ],
    }
  })
}

export function previewIndex(t, count) {
  if (t == null || t >= 7.78 || t < 0) return 0
  return Math.max(
    0,
    scanTimes.slice(0, count).findLastIndex((at) => t >= at),
  )
}
