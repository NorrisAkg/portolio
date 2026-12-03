import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createApp } from '../../../backend/dist/app.js'

async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  return `http://127.0.0.1:${server.address().port}`
}

function send(socketPath, path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath, path, method: options.method, headers: options.headers }, async (res) => {
      try {
        const chunks = []
        for await (const chunk of res) chunks.push(chunk)
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') })
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
    req.end(options.body)
  })
}

const article = {
  id: 'integration-article',
  createdAt: '2026-01-01T00:00:00.000Z',
  status: 'PUBLISHED',
  translations: [
    { locale: 'fr', title: 'Article témoin SSR', slug: 'article-temoin-ssr', content: 'Contenu témoin' },
    { locale: 'en', title: 'SSR fixture article', slug: 'ssr-fixture-article', content: 'Fixture content' },
  ],
}

test('Nuxt routes Nest liveness, legacy SSR requests, cookies and uploads', { timeout: 20_000 }, async (t) => {
  const nest = await createApp()
  t.after(() => nest.close())
  await nest.listen(0, '127.0.0.1')

  const legacy = createServer(async (req, res) => {
    if (req.url === '/uploads/fixture.txt') return res.end('preserved media')
    res.setHeader('content-type', 'application/json')
    if (req.url === '/api/articles?page=1&limit=3') {
      return res.end(JSON.stringify({ data: [article], meta: { total: 1, page: 1, limit: 3, totalPages: 1 } }))
    }
    if (req.url?.startsWith('/api/projects')) return res.end(JSON.stringify([]))
    if (req.url === '/api/auth/me') {
      res.setHeader('set-cookie', ['auth_token=renewed; Path=/; HttpOnly', 'other=value; Path=/'])
      const session = req.headers.cookie === 'auth_token=fixture'
        ? { id: 'fixture', email: 'admin@example.invalid', cookie: req.headers.cookie }
        : null
      return res.end(JSON.stringify(session))
    }
    if (req.url === '/api/upload' && req.method === 'POST') {
      const chunks = []
      for await (const chunk of req) chunks.push(chunk)
      return res.end(JSON.stringify({ body: Buffer.concat(chunks).toString(), type: req.headers['content-type'] }))
    }
    res.statusCode = 404
    res.end('{}')
  })
  const legacyOrigin = await listen(legacy)
  t.after(() => new Promise(resolve => legacy.close(resolve)))

  const dir = await mkdtemp(join(tmpdir(), 'portfolio-routing-'))
  const socket = join(dir, 'frontend.sock')
  const app = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      NITRO_UNIX_SOCKET: socket,
      NUXT_NEST_ORIGIN: await nest.getUrl(),
      NUXT_LEGACY_ORIGIN: legacyOrigin,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const exit = once(app, 'exit')
  t.after(async () => {
    app.kill()
    await exit
    await rm(dir, { recursive: true, force: true })
  })
  await Promise.race([
    once(app.stdout, 'data'),
    exit.then(([code]) => { throw new Error(`Nuxt exited before starting: ${code}`) }),
  ])

  const health = await send(socket, '/api/health')
  assert.equal(health.status, 200)
  assert.deepEqual(JSON.parse(health.body), { status: 'ok' })

  for (const [path, title] of [['/', 'Article témoin SSR'], ['/en', 'SSR fixture article']]) {
    const home = await send(socket, path)
    assert.equal(home.status, 200)
    assert.ok(home.body.includes(title), `missing SSR title on ${path}`)
  }

  const session = await send(socket, '/api/auth/me', { headers: { cookie: 'auth_token=fixture' } })
  assert.equal(session.status, 200)
  assert.equal(JSON.parse(session.body).cookie, 'auth_token=fixture')
  assert.deepEqual(session.headers['set-cookie'], ['auth_token=renewed; Path=/; HttpOnly', 'other=value; Path=/'])

  for (const localePrefix of ['', '/en']) {
    const admin = `${localePrefix}/admin`
    const guest = await send(socket, admin)
    assert.equal(guest.status, 302)
    assert.equal(guest.headers.location, `${admin}/login`)
    const authenticated = await send(socket, `${admin}/login`, { headers: { cookie: 'auth_token=fixture' } })
    assert.equal(authenticated.status, 302)
    assert.equal(authenticated.headers.location, admin)
  }

  const body = '--fixture\r\nContent-Disposition: form-data; name="file"; filename="fixture.txt"\r\n\r\nfixture\r\n--fixture--\r\n'
  const type = 'multipart/form-data; boundary=fixture'
  const upload = await send(socket, '/api/upload', {
    method: 'POST',
    headers: { 'content-type': type, 'content-length': Buffer.byteLength(body) },
    body,
  })
  assert.equal(upload.status, 200)
  assert.deepEqual(JSON.parse(upload.body), { body, type })

  const media = await send(socket, '/uploads/fixture.txt')
  assert.equal(media.status, 200)
  assert.equal(media.body, 'preserved media')
})
