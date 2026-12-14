import assert from 'node:assert/strict'
import { test } from 'node:test'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { createApp } from '../dist/app.js'
import { AuthAccounts } from '../dist/auth/auth-accounts.js'

const account = { id: 'existing-admin', email: 'admin@example.invalid' }
const password = 'password supplied by the original account'
const secret = 'fixture-only-session-signing-key'
const stored = { ...account, password: bcrypt.hashSync(password, 4) }

test('authenticates an existing bcrypt hash and uses the Nitro-compatible session contract', async (t) => {
  const previousSecret = process.env.JWT_SECRET
  const previousEnvironment = process.env.NODE_ENV
  process.env.JWT_SECRET = secret
  process.env.NODE_ENV = 'production'
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
    if (previousEnvironment === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = previousEnvironment
  })
  const app = await createApp()
  t.after(() => app.close())
  const accounts = app.get(AuthAccounts)
  t.mock.method(accounts, 'findByEmail', async (email) => email === stored.email ? stored : null)
  t.mock.method(accounts, 'findById', async (id) => id === account.id ? account : null)
  await app.listen(0, '127.0.0.1')
  const origin = await app.getUrl()

  const post = (path, body, headers = {}) => fetch(origin + path, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  })

  const invalid = await post('/api/auth/login', { email: account.email, password: 'incorrect' })
  assert.equal(invalid.status, 401)
  assert.equal(invalid.headers.get('set-cookie'), null)
  assert.equal((await post('/api/auth/login', { email: account.email })).status, 400)

  const login = await post('/api/auth/login', { email: account.email, password })
  assert.equal(login.status, 200)
  assert.deepEqual(await login.json(), { user: account })
  assert.equal(login.headers.get('cache-control'), 'no-store')
  const setCookie = login.headers.get('set-cookie')
  for (const attribute of ['HttpOnly', 'Secure', 'SameSite=Lax', 'Path=/', 'Max-Age=604800']) {
    assert.ok(setCookie.includes(attribute))
  }
  const cookie = setCookie.split(';')[0]
  const claims = jwt.verify(cookie.slice('auth_token='.length), secret, { algorithms: ['HS256'] })
  assert.equal(claims.id, account.id)
  assert.equal(claims.email, account.email)

  const session = await fetch(origin + '/api/auth/me', { headers: { cookie } })
  assert.equal(session.status, 200)
  assert.deepEqual(await session.json(), account)
  const legacyToken = jwt.sign(account, secret, { expiresIn: '7d' })
  const migratedSession = await fetch(origin + '/api/auth/me', { headers: { cookie: `auth_token=${legacyToken}` } })
  assert.deepEqual(await migratedSession.json(), account)
  const invalidSession = await fetch(origin + '/api/auth/me', { headers: { cookie: 'auth_token=invalid' } })
  assert.equal(await invalidSession.json(), null)
  assert.match(invalidSession.headers.get('set-cookie'), /Max-Age=0/)

  const logout = await post('/api/auth/logout', undefined, { cookie })
  assert.deepEqual(await logout.json(), { success: true })
  assert.match(logout.headers.get('set-cookie'), /^auth_token=;/)
  assert.match(logout.headers.get('set-cookie'), /Path=\/;.*Max-Age=0/)
  assert.equal(await (await fetch(origin + '/api/auth/me')).json(), null)
  delete process.env.JWT_SECRET
  const unavailable = await post('/api/auth/login', { email: account.email, password })
  assert.equal(unavailable.status, 503)
  assert.equal(unavailable.headers.get('set-cookie'), null)
})
