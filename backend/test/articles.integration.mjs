import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import jwt from 'jsonwebtoken'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient as Postgres } from '@prisma/client'
import { PrismaClient as MySQL } from '../dist/generated/prisma/client.js'
import { createApp } from '../dist/app.js'
import { AuthAccounts } from '../dist/auth/auth-accounts.js'

test('serves existing translations, paginates published articles and protects all editorial mutations', async t => {
  const url = new URL(process.env.PORTFOLIO_TEST_ARTICLES_URL)
  assert.equal(url.hostname, '127.0.0.1')
  assert.match(url.pathname, /^\/portfolio_test_articles[a-z0-9_]*$/)
  assert.ok(['postgresql:', 'mysql:'].includes(url.protocol))
  const postgres = url.protocol === 'postgresql:'
  const client = postgres ? new Postgres({ adapter: new PrismaPg({ connectionString: url.href }) })
    : new MySQL({ adapter: new PrismaMariaDb(url.href) })
  if (postgres) process.env.ARTICLES_LEGACY_DATABASE_URL = url.href
  else {
    delete process.env.ARTICLES_LEGACY_DATABASE_URL
    delete process.env.ARTICLE_SOURCE
    process.env.DATABASE_URL = url.href
  }
  process.env.JWT_SECRET = randomUUID()
  const id = randomUUID()
  const translations = ['fr', 'en'].map(locale => ({
    locale, slug: locale + id, title: locale + ' article', content: 'Texte intégral 🚀', description: 'Résumé',
  }))
  const fixtureIds = []
  t.after(async () => {
    try {
      await client.article.deleteMany({ where: { id: { in: fixtureIds } } })
    } finally {
      await client.$disconnect()
    }
  })
  const original = await client.article.create({ data: { status: 'PUBLISHED', translations: { create: translations } } })
  fixtureIds.push(original.id)
  const app = await createApp()
  t.after(() => app.close())
  t.mock.method(app.get(AuthAccounts), 'findById', async () => ({ id, email: 'admin@example.invalid' }))
  await app.listen(0, '127.0.0.1')
  const base = await app.getUrl() + '/api/articles'
  const token = jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1h' })
  const request = (path, method = 'GET', body, admin = false) => fetch(base + path, {
    method, headers: { 'content-type': 'application/json', ...(admin ? { cookie: 'auth_token=' + token } : {}) },
    body: body && JSON.stringify(body),
  })
  for (const key of [original.id, ...translations.map(row => row.slug)]) {
    const row = await (await request('/' + key)).json()
    assert.equal(row.id, original.id)
    assert.deepEqual(row.translations.sort((a,b) => a.locale.localeCompare(b.locale)), [...translations].reverse())
  }
  const before = (await (await request('')).json()).meta.total
  const body = { translations: translations.map(row => ({ ...row, slug: row.slug + '-new' })) }
  assert.equal((await request('', 'POST', body)).status, 401)
  const created = await request('', 'POST', body, true)
  assert.equal(created.status, 201)
  const draft = await created.json()
  fixtureIds.push(draft.id)
  assert.equal(draft.status, 'DRAFT')
  for (const path of ['?status=DRAFT', '/' + draft.id, '/' + body.translations[1].slug]) {
    assert.equal((await request(path)).status, 401)
    assert.equal((await request(path, 'GET', undefined, true)).status, 200)
  }
  assert.equal((await (await request('')).json()).meta.total, before)
  for (const [method, path] of [['PATCH','/'+draft.id], ['DELETE','/'+draft.id], ['POST','/'+draft.id+'/publish'],
    ['POST','/'+draft.id+'/unpublish'], ['POST','/batch']]) assert.equal((await request(path, method)).status, 401)
  const patch = { translations: [{ ...body.translations[0], title: 'Mis à jour' }] }
  const edited = await (await request('/'+draft.id, 'PATCH', patch, true)).json()
  assert.equal(edited.translations.find(row => row.locale === 'fr').title, 'Mis à jour')
  assert.deepEqual(edited.translations.find(row => row.locale === 'en'), body.translations[1])
  assert.equal((await request('/'+draft.id+'/publish', 'POST', undefined, true)).status, 200)
  const first = await (await request('?limit=1')).json()
  const next = await (await request('?limit=1&page=2')).json()
  assert.deepEqual(first.meta, { page: 1, limit: 1, total: before+1, totalPages: before+1 })
  assert.notEqual(first.data[0].id, next.data[0].id)
  assert.equal((await request('/'+draft.id)).status, 200)
  assert.equal((await request('/'+draft.id+'/unpublish', 'POST', undefined, true)).status, 200)
  assert.equal((await request('/batch', 'POST', { ids: [draft.id, randomUUID()], action: 'publish' }, true)).status, 404)
  assert.equal((await request('/'+draft.id)).status, 401)
  assert.equal((await request('/batch', 'POST', { ids: [draft.id], action: 'publish' }, true)).status, 200)
  assert.equal((await request('/batch', 'POST', { ids: [draft.id], action: 'unpublish' }, true)).status, 200)
  assert.equal((await request('/'+draft.id)).status, 401)
  assert.equal((await request('/'+draft.id, 'DELETE', undefined, true)).status, 204)
  assert.equal((await request('/'+draft.id)).status, 404)
})
