// The website has no provider credentials, tool runner, or public upload
// endpoint. A private Teammate can deliver one sanitized report to a waiting
// browser over a local-only socket. Nothing in the browser triggers a read.
import http from 'node:http'
import {
  constants,
  createCipheriv,
  createHash,
  createPublicKey,
  publicEncrypt,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'
import { mkdir, lstat, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { maxBytes, validateFeed } from '../src/store/parse.js'
import { sources, sourceIds } from '../src/store/sources.js'

const self = fileURLToPath(import.meta.url)
const digest = (value) => createHash('sha256').update(value).digest()
const namespace = digest(dirname(self)).toString('hex').slice(0, 12)
export const socket = join(tmpdir(), 'commerce-' + process.getuid() + '-' + namespace, 'inbox.sock')
const lifetime = 15 * 60 * 1000
const idFor = () => randomBytes(8).toString('hex').toUpperCase().match(/.{4}/g).join('-')
const answer = (res, status, data = {}) => {
  res.writeHead(status, {
    'content-type': 'application/json',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  })
  res.end(JSON.stringify(data))
}
async function read(req, limit) {
  if (req.method !== 'POST' || req.headers['content-type']?.split(';')[0] !== 'application/json')
    throw Error()
  const chunks = []
  let size = 0
  for await (const buf of req) {
    size += buf.length
    if (size > limit) throw Error()
    chunks.push(buf)
  }
  const value = JSON.parse(Buffer.concat(chunks).toString())
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error()
  return value
}

function wrap(inbox, feed, at) {
  const body = Buffer.from(JSON.stringify({ ...feed, asOf: at }))
  if (body.length > maxBytes) throw Error()
  const key = randomBytes(32)
  const iv = randomBytes(12)
  const aes = createCipheriv('aes-256-gcm', key, iv)
  aes.setAAD(Buffer.from(inbox.code + ':' + inbox.source))
  const encrypted = Buffer.concat([aes.update(body), aes.final(), aes.getAuthTag()])
  const wrapped = publicEncrypt(
    { key: inbox.key, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
    key,
  )
  return {
    payload: encrypted.toString('base64'),
    iv: iv.toString('base64'),
    key: wrapped.toString('base64'),
  }
}

export function inboxService(clock = Date.now) {
  const pending = new Map()
  const expire = () => {
    for (const [id, box] of pending) if (box.expires <= clock()) pending.delete(id)
  }
  async function web(req, res) {
    try {
      expire()
      const origin = req.headers.origin
      // Development origins may call the separate loopback port. The hosted
      // preview uses its private same-origin proxy; Origin is never identity.
      if (origin && /^https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(origin)) {
        res.setHeader('access-control-allow-origin', origin)
        res.setHeader('access-control-allow-methods', 'POST')
        res.setHeader('access-control-allow-headers', 'content-type')
        res.setHeader('vary', 'Origin')
        if (req.method === 'OPTIONS') return answer(res, 200)
      }
      const { source, publicKey, code, proof } = await read(req, 3072)
      const visitor = digest(String(req.headers['x-visitor-id'] ?? ''))
      if (req.url === '/inbox/start') {
        if (
          !sourceIds.includes(source) ||
          !sources[source].request ||
          typeof publicKey !== 'string'
        )
          return answer(res, 400)
        if (
          pending.size >= 96 ||
          [...pending.values()].filter((box) => box.visitor.equals(visitor)).length >= 10
        )
          return answer(res, 429)
        const key = createPublicKey({
          key: Buffer.from(publicKey, 'base64'),
          format: 'der',
          type: 'spki',
        })
        if (key.asymmetricKeyType !== 'rsa' || key.asymmetricKeyDetails?.modulusLength !== 2048)
          return answer(res, 400)
        const code = idFor(),
          proof = randomBytes(32).toString('hex'),
          expires = clock() + lifetime
        pending.set(code, { code, visitor, source, key, proof: digest(proof), expires })
        return answer(res, 201, { code, proof, expires })
      }
      if (!['/inbox/check', '/inbox/cancel'].includes(req.url)) return answer(res, 404)
      const box = pending.get(code)
      if (
        !box ||
        typeof proof !== 'string' ||
        !timingSafeEqual(box.proof, digest(proof)) ||
        !box.visitor.equals(visitor)
      )
        return answer(res, 404)
      if (req.url === '/inbox/check' && !box.envelope) return answer(res, 202)
      pending.delete(code)
      return answer(res, 200, req.url === '/inbox/cancel' ? {} : box.envelope)
    } catch {
      return answer(res, 400)
    }
  }
  async function local(req, res) {
    try {
      expire()
      if (req.url !== '/deliver') return answer(res, 404)
      const { code, report } = await read(req, maxBytes + 1024)
      const box = pending.get(code)
      if (!box) return answer(res, 404)
      if (box.envelope || report?.source !== box.source) return answer(res, 409)
      const feed = validateFeed(report.source, report.rows, { allowEmpty: true })
      const envelope = wrap(box, feed, clock())
      // Bound the total encrypted data this ephemeral mailbox can hold.
      if (
        [...pending.values()].reduce(
          (sum, b) => sum + (b.envelope?.payload.length ?? 0),
          envelope.payload.length,
        ) >
        32 * 1024 * 1024
      )
        return answer(res, 429)
      box.envelope = envelope
      return answer(res, 200, { rows: feed.rows.length })
    } catch {
      return answer(res, 422)
    }
  }
  return { web, local, expire }
}

export async function startMailbox({ port = 4332, socketPath = socket, clock } = {}) {
  const service = inboxService(clock)
  const parent = dirname(socketPath)
  await mkdir(parent, { recursive: true, mode: 0o700 })
  const st = await lstat(parent)
  if (!st.isDirectory() || st.uid !== process.getuid() || st.mode & 0o077)
    throw Error('Use a private mailbox folder.')
  const file = await lstat(socketPath).catch((e) => {
    if (e.code !== 'ENOENT') throw e
  })
  if (file) {
    if (!file.isSocket() || file.uid !== process.getuid()) throw Error('Unexpected mailbox path.')
    const live = await new Promise((resolve) => {
      const check = http.get({ socketPath, path: '/' }, (res) => {
        res.resume()
        resolve(true)
      })
      check.on('error', (err) => resolve(err.code !== 'ECONNREFUSED'))
    })
    if (live) throw Error('Mailbox already running.')
    await unlink(socketPath)
  }
  const web = http.createServer({ requestTimeout: 15000 }, service.web)
  const local = http.createServer({ requestTimeout: 15000 }, service.local)
  local.listen(socketPath)
  await once(local, 'listening')
  web.listen(port, '0.0.0.0')
  try {
    await once(web, 'listening')
  } catch (e) {
    local.close()
    throw e
  }
  const clear = setInterval(service.expire, 30000)
  clear.unref()
  function stop() {
    clearInterval(clear)
    web.close()
    local.close()
  }
  return { port: web.address().port, stop }
}
if (process.argv[1] && resolve(process.argv[1]) === self) {
  const { stop } = await startMailbox()
  process.once('SIGTERM', stop)
  process.once('SIGINT', stop)
  console.log('Private report inbox listening on port 4332')
}
