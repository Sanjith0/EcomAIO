export function download(filename, body, mime = 'text/plain') {
  const url = URL.createObjectURL(new Blob([body], { type: mime + ';charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export function monthDay(value) {
  return new Date(value + 'T12:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

export const channelIds = { amazon: 'Amazon', walmart: 'Walmart', tiktok: 'TikTok' }
export const labelIds = { buyshipping: 'Amazon', tiktokshipping: 'TikTok', pirateship: null }

export const emptyStore = () => ({
  name: '',
  dimensions: null,
  selected: [],
  feeds: {},
  reviewed: {},
  drafts: {},
  work: {},
  audience: {},
})
