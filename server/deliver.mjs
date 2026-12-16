// Usage: a successful reader writes a single JSON batch to stdin. The public
// routing code identifies a waiting tab; it never authorizes a data read.
import http from 'node:http'
import { socket } from './handoff.mjs'
import { maxBytes } from '../src/store/parse.js'

const code = process.argv[2]?.toUpperCase()
const errors = {
  404: 'That inbox is closed or expired. Ask the seller to open a new one.',
  409: 'Wrong data source, or a report is already waiting.',
  422: 'Invalid or oversized report. Check the layout and request a smaller window.',
  429: 'Mailbox full. Collect existing reports first.',
}
async function run() {
  if (!/^(?:[0-9A-F]{4}-){3}[0-9A-F]{4}$/.test(code)) throw Error()
  const chunks = []
  let bytes = 0
  for await (const buf of process.stdin) {
    bytes += buf.length
    if (bytes > maxBytes) throw Error()
    chunks.push(buf)
  }
  const report = JSON.parse(Buffer.concat(chunks).toString())
  const { statusCode } = await new Promise((done, reject) => {
    const req = http.request(
      {
        socketPath: socket,
        path: '/deliver',
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        timeout: 15000,
      },
      (res) => {
        res.resume()
        done(res)
      },
    )
    req.on('timeout', () => req.destroy())
    req.on('error', reject)
    req.end(JSON.stringify({ code, report }))
  })
  if (statusCode === 200) console.log('Report delivered. Review it in the waiting store tab.')
  else {
    console.error(errors[statusCode] || 'Report not delivered. Reopen the private inbox.')
    process.exitCode = 1
  }
}
run().catch(() => {
  console.error('Nothing delivered. Check your read, report size, inbox code and running mailbox.')
  process.exitCode = 1
})
