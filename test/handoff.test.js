import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { webcrypto } from 'node:crypto'
import { startMailbox } from '../server/handoff.mjs'

const subtle = webcrypto.subtle
const order = {
  id: 'Q-01',
  date: '2026-01-02',
  fulfillment: 'Merchant',
  qty: 1,
  amount: 5,
  unknown: 'omitted',
}
const report = { source: 'amazon', rows: [order] }
const identity = ({ code, proof }) => ({ code, proof })
const decode = (s) => Buffer.from(s, 'base64')
const post = (endpoint, path, payload, visitor) =>
  new Promise((resolve, reject) => {
    const headers = { 'content-type': 'application/json' }
    if (visitor) headers['x-visitor-id'] = visitor
    const req = http.request({ ...endpoint, path, method: 'POST', headers }, (res) => {
      let body = ''
      res.on('data', (chunk) => (body += chunk))
      res.on('end', () =>
        resolve({
          status: res.statusCode,
          body: JSON.parse(body),
          cache: res.headers['cache-control'],
        }),
      )
    })
    req.on('error', reject)
    req.end(JSON.stringify(payload))
  })

async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), 'seller-inbox-'))
  const socketPath = join(dir, 'reports.sock')
  let now = 2000000000000
  const box = await startMailbox({ port: 0, socketPath, clock: () => now })
  t.after(async () => {
    box.stop()
    await rm(dir, { force: true, recursive: true })
  })
  const call = (path, data, visitor = 'one') =>
    post({ host: '127.0.0.1', port: box.port }, path, data, visitor)
  const deliver = (target, payload = report) =>
    post({ socketPath }, '/deliver', { code: target.code, report: payload })
  const start = async (visitor = 'one', source = 'amazon') => {
    const keys = await subtle.generateKey(
      {
        name: 'RSA-OAEP',
        hash: 'SHA-256',
        publicExponent: new Uint8Array([1, 0, 1]),
        modulusLength: 2048,
      },
      false,
      ['encrypt', 'decrypt'],
    )
    const publicKey = Buffer.from(await subtle.exportKey('spki', keys.publicKey)).toString('base64')
    const result = await call('/inbox/start', { source, publicKey }, visitor)
    assert.equal(result.status, 201)
    assert.equal(result.body.expires - now, 900000)
    assert.equal(result.cache, 'no-store')
    assert.match(result.body.code, /^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/)
    return { ...result.body, key: keys.privateKey, source }
  }
  return {
    start,
    call,
    deliver,
    advance: (milliseconds) => {
      now += milliseconds
    },
  }
}

test('a single encrypted report goes only to its own waiting tab and never to the public route', async (t) => {
  const { call, deliver, start } = await setup(t)
  const [one, two] = await Promise.all([start(), start('two')])
  assert.notEqual(one.code, two.code)
  assert.equal((await call('/inbox/check', identity(one))).status, 202)
  assert.equal((await call('/deliver', { code: one.code, report })).status, 404)
  assert.equal((await deliver(one)).status, 200)
  assert.equal((await deliver(one)).status, 409)
  assert.equal((await call('/inbox/check', identity(two), 'two')).status, 202)
  assert.equal((await call('/inbox/check', identity(one), 'two')).status, 404)
  assert.equal((await call('/inbox/check', { code: one.code })).status, 404)
  const received = await call('/inbox/check', identity(one))
  assert.equal(received.status, 200)
  assert.equal(received.cache, 'no-store')
  const wire = received.body
  assert.deepEqual(Object.keys(wire).sort(), ['iv', 'key', 'payload'])
  assert.doesNotMatch(JSON.stringify(wire), /Q-01|omitted/)
  const key = await subtle.decrypt({ name: 'RSA-OAEP' }, one.key, decode(wire.key))
  const aes = await subtle.importKey('raw', key, { name: 'AES-GCM' }, false, ['decrypt'])
  const bytes = await subtle.decrypt(
    { name: 'AES-GCM', iv: decode(wire.iv), additionalData: Buffer.from(one.code + ':amazon') },
    aes,
    decode(wire.payload),
  )
  const data = JSON.parse(Buffer.from(bytes))
  assert.equal(data.source, 'amazon')
  assert.equal(data.rows[0].id, order.id)
  assert.equal(data.rows[0].unknown, undefined)
  assert.equal(data.rows[0].shipping, null)
  assert.equal((await call('/inbox/check', identity(one))).status, 404)
  assert.equal((await deliver(one)).status, 404)
})

test('missing authorizations are never emulated for file-only sources; invalid deliveries do not replace a report', async (t) => {
  const { start, call, deliver } = await setup(t)
  assert.equal((await call('/inbox/start', { source: 'pirateship', publicKey: '' })).status, 400)
  const box = await start()
  assert.equal((await deliver(box, { ...report, source: 'walmart' })).status, 409)
  assert.equal((await deliver(box, { ...report, rows: [{ id: 'missing-date' }] })).status, 422)
  assert.equal((await call('/inbox/check', identity(box))).status, 202)
  assert.equal((await deliver(box, { ...report, rows: [] })).status, 200)
  assert.equal((await call('/inbox/cancel', identity(box))).status, 200)
  assert.equal((await call('/inbox/check', identity(box))).status, 404)
})

test('an unclaimed report expires, including for a local preview without visitor metadata', async (t) => {
  const { start, advance, call, deliver } = await setup(t)
  const box = await start(null)
  assert.equal((await deliver(box)).status, 200)
  advance(900000)
  assert.equal((await call('/inbox/check', identity(box), null)).status, 404)
  assert.equal((await deliver(box)).status, 404)
})
