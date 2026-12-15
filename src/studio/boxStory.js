import { money, round } from '../model.js'
import { estimatePacking } from '../packing.js'
import { chapters, story, rateAt } from './story.js'

// The customer-facing numbers, film and checker read the same estimates.
// The held Amazon order is deliberately separate: it uses the stock catalog.
const single = estimatePacking({ qty: 1 })
const pair = estimatePacking({ qty: 2 })
const saving = round(pair.singles.total - pair.best.total)
const along = (axis) =>
  pair.plans.find((p) => p.cartons.length === 1 && p.cartons[0].grid[axis] === 2)
export const fitStory = {
  single: single.best,
  pair: pair.best,
  plans: pair.plans,
  apart: pair.singles,
  saving,
  examples: [along(0), along(1), along(2), pair.singles],
  rateCount: pair.plans.reduce((s, p) => s + p.rates.length, 0),
}
export const boxChapters = [
  {
    start: 0,
    name: 'One item',
    image: './images/gear0.webp',
    title: 'The first item fits.',
    description: 'One protected Trail Cooler needs 15 × 12 × 10 inches inside the box.',
    action: 'Try one item',
    page: 'finder',
    settings: { qty: 1 },
  },
  {
    start: 6,
    name: 'Four layouts',
    image: './images/cartons.webp',
    title: 'Two items. Four ways to ship.',
    description:
      'Compare three single-box layouts with two separate boxes, including the cost of both labels.',
    action: 'Compare boxes',
    page: 'finder',
    settings: { qty: 2 },
  },
  {
    start: 15,
    name: 'Best price',
    image: './studio/carton.webp',
    title: 'One box saves ' + money(saving) + '.',
    description: 'All three single boxes tie on postage. The stacked layout needs less cardboard.',
    action: 'See all rates',
    page: 'finder',
    settings: { qty: 2 },
    tab: 'rates',
  },
  {
    ...chapters[3],
    name: 'Label review',
    description:
      'A separate three-item order uses a stock box. Approve an extra day in transit to save ' +
      story.saving +
      '.',
  },
  chapters[4],
]
export const quantityAt = 4.83
export const fitAt = [9.42, 10.23, 11.01, 11.68]
export const compareAt = 21.15
export const boxMarks = {
  clicks: [quantityAt, ...fitAt, compareAt, rateAt],
  events: [0, 2.8, 4.83, 6, 8.8, 11.8, 15, 19, 21.15, 23, 26, 29, 32.5, 36.5, rateAt, 42, 46, 49.2],
  types: [],
}
