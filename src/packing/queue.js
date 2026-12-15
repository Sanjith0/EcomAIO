import { names, round, sum } from '../model.js'
import { estimatePacking } from '../packing.js'

export function previewOrders(orders, settings) {
  return orders
    .filter((o) => !o.fba && (o.stage === 'To pack' || o.stage === 'On hold'))
    .sort((a, b) => Number(b.stage === 'On hold') - Number(a.stage === 'On hold') || b.qty - a.qty)
    .map((order) => {
      const { qty, dest } = order
      const { best, singles, plans } = estimatePacking({ ...settings, qty, dest })
      return {
        order,
        best,
        unavailable: best ? null : plans.length ? 'No rate within deadline' : 'No carton fits',
        savings: qty > 1 && best && singles ? round(singles.total - best.total) : null,
      }
    })
}

const normalize = (text) => text.toLowerCase().replace(/[,#]/g, '')

export function matchOrders(previews, query) {
  const words = normalize(query).trim().split(/\s+/)
  return previews.filter(({ order, best }) => {
    const text = normalize(
      [
        order.id,
        order.city,
        names[order.channel],
        order.items.name,
        order.items.sku,
        order.stage,
        best?.rate.carrier,
      ].join(' '),
    )
    return words.every((word) => text.includes(word))
  })
}

// Null means a comparison isn't available. A genuine zero still counts.
export function savingsFor(previews) {
  const comparable = previews.filter((row) => row.savings !== null)
  return {
    count: comparable.length,
    held: comparable.filter(({ order }) => order.stage === 'On hold').length,
    savings: sum(comparable, (row) => row.savings),
  }
}
