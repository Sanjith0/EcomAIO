import { validateFeed } from './parse.js'

function endpoint() {
  const value = window.commerceInbox
  if (typeof value === 'string' && value && !value.startsWith('__' + 'PORT'))
    return value.replace(/\/$/, '')
  if (['localhost', '127.0.0.1'].includes(location.hostname))
    return location.protocol + '//' + location.hostname + ':4332'
  throw Error('The private inbox is not configured here. Import a report instead.')
}

async function send(path, payload) {
  const url = endpoint() + '/inbox/' + path
  let response
  try {
    response = await fetch(url, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(16000),
    })
  } catch {
    throw Error('Cannot reach the private inbox. Retry or import a report instead.')
  }
  if (response.status === 429)
    throw Error('Too many open requests. Close older ones or wait for them to expire.')
  if (response.status === 404)
    throw Error('Inbox expired or unavailable. Start again in this tab or import a report.')
  if (!response.ok) throw Error('Inbox unavailable. Retry or import a report instead.')
  if (response.status === 202) return null
  try {
    return await response.json()
  } catch {
    throw Error('Unexpected inbox response. Try a file import instead.')
  }
}

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))
const ref = (box) => ({ code: box.code, proof: box.proof })
export async function begin(source) {
  if (!globalThis.crypto?.subtle)
    throw Error('The private inbox needs a secure browser. You can still import a report.')
  const keys = await crypto.subtle.generateKey(
    {
      name: 'RSA-OAEP',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    false,
    ['encrypt', 'decrypt'],
  )
  const spki = await crypto.subtle.exportKey('spki', keys.publicKey)
  const data = await send('start', {
    source,
    publicKey: btoa(String.fromCharCode(...new Uint8Array(spki))),
  })
  if (!data?.code || !data.proof || !data.expires)
    throw Error('Missing inbox details. Try a file import instead.')
  return { ...data, source, key: keys.privateKey }
}
export async function collect(box) {
  const wrapped = await send('check', ref(box))
  if (!wrapped) return null
  try {
    const key = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, box.key, bytes(wrapped.key))
    const aes = await crypto.subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['decrypt'])
    const additionalData = new TextEncoder().encode(box.code + ':' + box.source)
    const payload = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(wrapped.iv), additionalData },
      aes,
      bytes(wrapped.payload),
    )
    const report = JSON.parse(new TextDecoder().decode(payload))
    if (report?.source !== box.source) throw Error()
    const checked = validateFeed(box.source, report.rows, { allowEmpty: true })
    return { ...checked, asOf: report.asOf, via: 'handoff' }
  } catch {
    throw Error('The report could not be verified. Request a fresh report or import a file.')
  }
}
export const cancel = (box) => send('cancel', ref(box)).catch(() => {})
