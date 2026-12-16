// Sample assumptions for local handoff only. Fuel and labor cover all runs in a day.
export const DEFAULT_COSTS = Object.freeze({
  ups: 42.5,
  usps: 26.5,
  fedex: 35.5,
  pickups: 7,
  days: 7,
  fuel: 4,
  labor: 16,
})

export function validCost(key, value) {
  if (key === 'pickups' || key === 'days') {
    return /^\d+$/.test(value) && +value >= (key === 'days' ? 1 : 0) && +value <= 7
  }
  return /^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(value) && +value < 10000
}

const cents = (amount) => Math.round(amount * 100)

export function weeklyComparison(costs = DEFAULT_COSTS) {
  // An empty or invalid field isn't a zero-dollar rate. Withhold the comparison
  // until every input is usable, including when editing a winning option.
  if (!Object.keys(DEFAULT_COSTS).every((key) => validCost(key, costs[key]))) return null
  const { ups, usps, fedex, pickups, days, fuel, labor } = costs
  const uspsTotal = cents(usps) * pickups
  const pickup = cents(ups) + uspsTotal + cents(fedex)
  const fuelTotal = cents(fuel) * days
  const laborTotal = cents(labor) * days
  const drive = fuelTotal + laborTotal
  return {
    pickup: pickup / 100,
    drive: drive / 100,
    savings: (pickup - drive) / 100,
    uspsTotal: uspsTotal / 100,
    fuelTotal: fuelTotal / 100,
    laborTotal: laborTotal / 100,
  }
}
