import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createApp } from '../dist/app.js'

test('serves a liveness check without opening a database connection', async (t) => {
  const app = await createApp()
  t.after(() => app.close())
  await app.listen(0, '127.0.0.1')

  const response = await fetch(new URL('/api/health', await app.getUrl()))

  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })
})

test('reports database unavailability without leaking configuration', async (t) => {
  const configuredUrl = process.env.DATABASE_URL
  delete process.env.DATABASE_URL
  t.after(() => {
    if (configuredUrl !== undefined) process.env.DATABASE_URL = configuredUrl
  })

  const app = await createApp()
  t.after(() => app.close())
  await app.listen(0, '127.0.0.1')

  const response = await fetch(new URL('/api/health/ready', await app.getUrl()))

  assert.equal(response.status, 503)
  assert.equal((await response.json()).message, 'Database unavailable')
})
