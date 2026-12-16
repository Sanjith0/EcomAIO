import { sources, stores, labelSources } from './sources.js'
import { channelIds } from './helpers.js'

const keyOf = (r) => r.channel + ':' + r.id
const round = (n) => Math.round((n + Number.EPSILON) * 100) / 100
const add = (rows, key) =>
  rows.reduce((sum, row) => sum + Math.round((row[key] ?? 0) * 100), 0) / 100
const groupKey = (r) => r.channel + ':' + r.qty
const median = (values) => {
  values.sort((a, b) => a - b)
  const n = values.length
  return n % 2 ? values[(n - 1) / 2] : round((values[n / 2 - 1] + values[n / 2]) / 2)
}
export const isQueue = (r) => r.fulfillment === 'Merchant' && ['Open', 'Packed'].includes(r.status)

// Each source is a complete replacement, never an appended report. Forget
// any decisions whose supporting numbers or parcel details could have changed.
export function withFeed(shop, id, feed) {
  const feeds = { ...shop.feeds }
  if (feed) feeds[id] = feed
  else delete feeds[id]
  const patch = { feeds }
  if (!shop.selected.includes(id) && feed) patch.selected = [...shop.selected, id]
  if (stores.includes(id) || labelSources.includes(id)) {
    patch.reviewed = {}
    patch.work = { ...shop.work, finder: {}, dispatch: {} }
  }
  if (id === 'supplies') patch.work = { ...shop.work, finder: {}, supplies: {} }
  // Preserve outreach text but never carry an incentive decision across
  // different reporting periods or a removed affiliate report.
  if (id === 'affiliates')
    patch.drafts = Object.fromEntries(
      Object.entries(shop.drafts)
        .filter(([, d]) => d.evidence || d.pitch)
        .map(([key, { name, evidence, pitch }]) => [
          key,
          { name, evidence, pitch, reviewed: false },
        ]),
    )
  return { ...shop, ...patch }
}

export function ledger(feeds, reviewed = {}, ceiling = null) {
  const counts = Object.fromEntries(stores.map((k) => [channelIds[k], feeds[k]?.rows.length ?? 0]))
  const labelsByOrder = new Map(),
    costByDate = new Map()
  let linked = 0,
    unmatched = 0,
    conflicts = 0,
    archived = 0
  const addDay = (date, amount) => {
    const rec = costByDate.get(date) ?? { date, value: 0, records: 0 }
    rec.value = round(rec.value + amount)
    rec.records++
    costByDate.set(date, rec)
  }
  for (const id of labelSources) {
    for (const row of feeds[id]?.rows ?? []) {
      const key = keyOf(row)
      if (!labelsByOrder.has(key)) labelsByOrder.set(key, [])
      labelsByOrder.get(key).push({ ...row, source: id })
      unmatched++
    }
  }
  const grouped = new Map()
  const orders = stores
    .flatMap((id) =>
      (feeds[id]?.rows ?? []).map((row) => {
        const key = keyOf(row)
        const matched = labelsByOrder.get(key) ?? []
        const conflict = new Set(matched.map((r) => r.source)).size > 1
        const merchant = row.fulfillment === 'Merchant' && row.status !== 'Cancelled'
        const usable = merchant && !conflict
        const multiple = matched.length > 1
        const postage = usable ? (matched.length ? add(matched, 'shipping') : row.shipping) : null
        const one = usable && matched.length === 1 ? matched[0] : null
        const record = {
          ...row,
          key,
          shipping: postage,
          conflict,
          labels: matched.length,
          labelSource: conflict
            ? 'Conflicting reports'
            : usable && matched.length
              ? sources[matched[0].source].name
              : postage != null
                ? 'Order report'
                : null,
          carrier: multiple ? null : (one?.carrier ?? row.carrier),
          service: multiple ? null : (one?.service ?? row.service),
        }
        // More than one label is not evidence for the size of a single box.
        for (const k of ['length', 'width', 'height', 'weight'])
          record[k] = multiple ? null : (one?.[k] ?? row[k])
        if (matched.length) {
          unmatched -= matched.length
          if (conflict) conflicts++
          else if (!merchant) archived += matched.length
          else {
            linked += matched.length
            matched.forEach((r) => addDay(r.date, r.shipping))
          }
        } else if (postage != null) addDay(row.labelDate ?? row.date, postage)
        if (postage > 0 && row.qty != null) {
          const group = groupKey(record)
          if (!grouped.has(group)) grouped.set(group, [])
          grouped.get(group).push(postage)
        }
        return record
      }),
    )
    .sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key))
  const baselines = new Map()
  for (const [key, values] of grouped) if (values.length >= 4) baselines.set(key, median(values))
  const exceptions = []
  for (const o of orders) {
    const typical = baselines.get(groupKey(o))
    const limit = ceiling > 0 ? ceiling : typical ? round(typical * 1.5) : null
    if (typical) o.typical = typical
    if (limit && o.shipping > limit) {
      o.limit = limit
      o.reviewed = reviewed[o.key] === true
      exceptions.push(o)
    }
  }
  exceptions.sort((a, b) => Number(a.reviewed) - Number(b.reviewed) || b.shipping - a.shipping)
  const active = orders.filter((o) => o.status !== 'Cancelled')
  const merchant = active.filter((o) => o.fulfillment === 'Merchant')
  const priced = merchant.filter((o) => o.shipping != null)
  const knownSales = active.filter((o) => o.sales != null)
  return {
    counts,
    orders,
    merchant,
    active,
    priced,
    linked,
    unmatched,
    archived,
    conflicts,
    exceptions,
    pending: exceptions.filter((o) => !o.reviewed).length,
    queue: merchant.filter(isQueue),
    sales: knownSales.length ? add(knownSales, 'sales') : null,
    salesCount: knownSales.length,
    spend: priced.length ? add(priced, 'shipping') : null,
    days: [...costByDate.values()].sort((a, b) => a.date.localeCompare(b.date)),
    fba: active.filter((o) => o.fulfillment === 'FBA').length,
    unverified: active.filter((o) => o.fulfillment === 'Unknown').length,
  }
}

export function activity(rows, key) {
  const groups = new Map()
  const metrics =
    key === 'creator'
      ? ['orders', 'sales', 'commission', 'clicks', 'views']
      : ['spend', 'orders', 'sales', 'clicks']
  for (const row of rows) {
    const entry = groups.get(row[key]) ?? {
      name: row[key],
      videos: new Set(),
      dates: new Set(),
      ...Object.fromEntries(metrics.map((m) => [m, 0])),
    }
    for (const m of metrics)
      entry[m] = entry[m] == null || row[m] == null ? null : round(entry[m] + row[m])
    if (row.video) entry.videos.add(row.video)
    entry.dates.add(row.date)
    groups.set(row[key], entry)
  }
  const by = key === 'creator' ? 'sales' : 'spend'
  return [...groups.values()].sort((a, b) => (b[by] ?? 0) - (a[by] ?? 0))
}
