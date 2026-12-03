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

test('serves existing bilingual projects, enforces draft access and updates technology links', async t => {
  const url = new URL(process.env.PORTFOLIO_TEST_PROJECTS_URL)
  assert.equal(url.hostname, '127.0.0.1')
  assert.match(url.pathname, /^\/portfolio_test_projects[a-z0-9_]*$/)
  assert.ok(['postgresql:', 'mysql:'].includes(url.protocol))
  const postgres = url.protocol === 'postgresql:'
  const client = postgres ? new Postgres({ adapter: new PrismaPg({ connectionString: url.href }) })
    : new MySQL({ adapter: new PrismaMariaDb(url.href) })
  if (postgres) process.env.PROJECTS_LEGACY_DATABASE_URL = url.href
  else {
    delete process.env.PROJECTS_LEGACY_DATABASE_URL
    delete process.env.PROJECT_SOURCE
    process.env.DATABASE_URL = url.href
  }
  process.env.JWT_SECRET = randomUUID()
  const id = randomUUID()
  const translations = ['fr', 'en'].map(locale => ({
    locale, slug: locale + id, title: locale + ' article', content: 'Texte intégral 🚀', description: 'Résumé', outcome: 'Résultat', durationLabel: 'Deux mois',
  }))
  const tech = await client.technology.create({ data: { name: id, slug: id } })
  const fixtureIds = []
  t.after(async () => {
    try {
      await client.project.deleteMany({ where: { id: { in: fixtureIds } } })
      await client.technology.delete({ where: { id: tech.id } })
    } finally {
      await client.$disconnect()
    }
  })
  const original = await client.project.create({ data: { status: 'PUBLISHED', year: '2025', dur: '2m', featured: true, technologies: { connect: { id: tech.id } }, translations: { create: translations } } })
  fixtureIds.push(original.id)
  const app = await createApp()
  t.after(() => app.close())
  t.mock.method(app.get(AuthAccounts), 'findById', async () => ({ id, email: 'admin@example.invalid' }))
  await app.listen(0, '127.0.0.1')
  const base = await app.getUrl() + '/api/projects'
  const token = jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '1h' })
  const request = (path, method = 'GET', body, admin = false) => fetch(base + path, {
    method, headers: { 'content-type': 'application/json', ...(admin ? { cookie: 'auth_token=' + token } : {}) },
    body: body && JSON.stringify(body),
  })
  for (const key of [original.id, ...translations.map(row => row.slug)]) {
    const row = await (await request('/' + key)).json()
    assert.equal(row.id, original.id)
    assert.equal(row.technologies[0].id, tech.id)
    assert.deepEqual(row.translations.sort((a,b) => a.locale.localeCompare(b.locale)), [...translations].reverse())
  }
  const techList = await (await fetch(await app.getUrl() + '/api/technologies')).json()
  assert.ok(techList.some(row => row.id === tech.id))
  const featured = await (await request('?featured=true')).json()
  assert.ok(featured.some(row => row.id === original.id))
  const other = await (await request('?featured=false')).json()
  assert.ok(other.every(row => !row.featured))
  const body = { year: '2026', dur: '2m', technologyIds: [tech.id],
    translations: translations.map(row => ({ ...row, slug: row.slug + '-new' })) }
  assert.equal((await request('', 'POST', body)).status, 401)
  const created = await request('', 'POST', body, true)
  assert.equal(created.status, 201)
  const draft = await created.json()
  fixtureIds.push(draft.id)
  assert.equal(draft.status, 'DRAFT')
  for (const path of ['?status=ALL', '?status=DRAFT', '/' + draft.id, '/' + body.translations[1].slug]) {
    assert.equal((await request(path)).status, 401)
    assert.equal((await request(path, 'GET', undefined, true)).status, 200)
  }
  assert.ok((await (await request('')).json()).every(row => row.status === 'PUBLISHED'))
  for (const [method, path] of [['PATCH','/'+draft.id], ['DELETE','/'+draft.id], ['POST','/'+draft.id+'/publish'],
    ['POST','/'+draft.id+'/unpublish'], ['POST','/batch']]) assert.equal((await request(path, method)).status, 401)
  const patch = { technologyIds: [], translations: [{ ...body.translations[0], title: 'Mis à jour' }] }
  const edited = await (await request('/'+draft.id, 'PATCH', patch, true)).json()
  assert.deepEqual(edited.technologies, [])
  assert.equal(edited.translations.find(row => row.locale === 'fr').title, 'Mis à jour')
  assert.deepEqual(edited.translations.find(row => row.locale === 'en'), body.translations[1])
  assert.equal((await request('/'+draft.id+'/publish', 'POST', undefined, true)).status, 200)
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
