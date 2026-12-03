import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import bcrypt from 'bcryptjs'
import { Pool } from 'pg'
import { createApp } from '../dist/app.js'

test('authenticates against the existing PostgreSQL schema using only SELECT privileges', async (t) => {
  const fixtureUrl = new URL(process.env.PORTFOLIO_TEST_AUTH_DATABASE_URL)
  assert.equal(fixtureUrl.protocol, 'postgresql:')
  assert.equal(fixtureUrl.hostname, '127.0.0.1')
  assert.match(fixtureUrl.pathname, /^\/portfolio_test_[a-z0-9_]+$/)

  const fixture = new Pool({ connectionString: fixtureUrl.toString() })
  t.after(() => fixture.end())
  const id = randomUUID()
  const email = `${id}@example.invalid`
  const password = 'fixture original password'
  const hash = await bcrypt.hash(password, 4)
  await fixture.query('INSERT INTO public.users (id, email, password) VALUES ($1, $2, $3)', [id, email, hash])

  const previousUrl = process.env.AUTH_LEGACY_DATABASE_URL
  const previousSecret = process.env.JWT_SECRET
  const readerUrl = new URL(fixtureUrl)
  readerUrl.username = 'portfolio_auth_reader'
  readerUrl.password = ''
  process.env.AUTH_LEGACY_DATABASE_URL = readerUrl.toString()
  process.env.JWT_SECRET = 'fixture-only-postgres-signing-key'
  t.after(() => {
    if (previousUrl === undefined) delete process.env.AUTH_LEGACY_DATABASE_URL
    else process.env.AUTH_LEGACY_DATABASE_URL = previousUrl
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })

  const app = await createApp()
  t.after(() => app.close())
  await app.listen(0, '127.0.0.1')
  const origin = await app.getUrl()
  const login = await fetch(origin + '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  assert.equal(login.status, 200)
  assert.deepEqual(await login.json(), { user: { id, email } })
  const cookie = login.headers.get('set-cookie').split(';')[0]
  const session = await fetch(origin + '/api/auth/me', { headers: { cookie } })
  assert.deepEqual(await session.json(), { id, email })

  const persisted = await fixture.query('SELECT password FROM public.users WHERE id = $1', [id])
  assert.equal(persisted.rows[0].password, hash)
})
