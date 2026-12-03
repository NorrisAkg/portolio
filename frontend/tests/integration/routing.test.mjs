import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer, request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import bcrypt from 'bcryptjs'
import { createApp } from '../../../backend/dist/app.js'
import { ProjectStore } from '../../../backend/dist/projects/project-store.js'
import { ArticleStore } from '../../../backend/dist/articles/article-store.js'
import { AuthAccounts } from '../../../backend/dist/auth/auth-accounts.js'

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

test('Nuxt logs in and out with Nest and forwards the admin session during SSR', { timeout: 20_000 }, async (t) => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'fixture-only-ssr-signing-key'
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const user = { id: 'existing-account', email: 'admin@example.invalid' }
  const password = 'fixture password'
  const stored = { ...user, password: bcrypt.hashSync(password, 4) }
  const nest = await createApp()
  t.after(() => nest.close())
  const accounts = nest.get(AuthAccounts)
  t.mock.method(accounts, 'findByEmail', async (email) => email === user.email ? stored : null)
  t.mock.method(accounts, 'findById', async (id) => id === user.id ? user : null)
  t.mock.method(nest.get(ArticleStore), 'list', async ({ page, limit }) => ({
    data: [article], meta: { total: 1, page, limit, totalPages: 1 },
  }))
  const projects = nest.get(ProjectStore)
  const technologies = [{ id: 'tech', name: 'SSR technology', slug: 'tech', icon: null }]
  t.mock.method(projects, 'technologies', async () => technologies)
  const projectList = t.mock.method(projects, 'list', async () => [{
    id: 'project', year: '2026', dur: '1m', tone: 'cool', featured: true, status: 'PUBLISHED',
    technologies, translations: [
      { locale: 'fr', title: 'Projet témoin SSR', slug: 'projet', description: 'Projet' },
      { locale: 'en', title: 'SSR fixture project', slug: 'project', description: 'Project' },
    ],
  }])
  await nest.listen(0, '127.0.0.1')

  const legacy = createServer(async (req, res) => {
    if (req.url === '/uploads/fixture.txt') return res.end('preserved media')
    res.setHeader('content-type', 'application/json')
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

  const catalogue = await send(socket, '/api/technologies')
  assert.deepEqual(JSON.parse(catalogue.body), technologies)
  for (const [path, title] of [['/projects', 'Projet témoin SSR'], ['/en/projects', 'SSR fixture project']]) {
    const page = await send(socket, path)
    assert.equal(page.status, 200)
    assert.ok(page.body.includes(title))
  }

  const json = JSON.stringify({ email: user.email, password })
  const login = await send(socket, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(json) },
    body: json,
  })
  assert.equal(login.status, 200)
  assert.deepEqual(JSON.parse(login.body), { user })
  assert.equal(login.headers['cache-control'], 'no-store')
  assert.match(login.headers['set-cookie'][0], /; HttpOnly; SameSite=Lax/)
  const cookie = login.headers['set-cookie'][0].split(';')[0]

  const session = await send(socket, '/api/auth/me', { headers: { cookie } })
  assert.equal(session.status, 200)
  assert.deepEqual(JSON.parse(session.body), user)

  for (const localePrefix of ['', '/en']) {
    const admin = `${localePrefix}/admin`
    const guest = await send(socket, admin)
    assert.equal(guest.status, 302)
    assert.equal(guest.headers.location, `${admin}/login`)
    const authenticated = await send(socket, `${admin}/login`, { headers: { cookie } })
    assert.equal(authenticated.status, 302)
    assert.equal(authenticated.headers.location, admin)
    assert.equal((await send(socket, admin, { headers: { cookie } })).status, 200)
  }
  assert.equal(projectList.mock.calls.filter(call => call.arguments[0].status === 'DRAFT').length, 2)
  const invalid = await send(socket, '/admin', { headers: { cookie: 'auth_token=invalid' } })
  assert.equal(invalid.headers.location, '/admin/login')
  assert.match(invalid.headers['set-cookie'][0], /^auth_token=; Path=\/; Max-Age=0/)
  assert.equal(invalid.headers['cache-control'], 'private, no-store')

  const logout = await send(socket, '/api/auth/logout', { method: 'POST', headers: { cookie } })
  assert.equal(logout.status, 200)
  assert.deepEqual(JSON.parse(logout.body), { success: true })
  assert.match(logout.headers['set-cookie'][0], /^auth_token=; Path=\/; Max-Age=0/)
  assert.equal(JSON.parse((await send(socket, '/api/auth/me')).body), null)
  assert.equal((await send(socket, '/admin')).headers.location, '/admin/login')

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
