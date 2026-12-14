import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import bcrypt from 'bcryptjs'
import { DatabaseService } from '../dist/database.service.js'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from '../dist/generated/prisma/client.js'
import { createApp } from '../dist/app.js'

function testDatabaseUrl() {
  const url = new URL(process.env.PORTFOLIO_TEST_DATABASE_URL)
  assert.equal(url.protocol, 'mysql:')
  assert.equal(url.hostname, '127.0.0.1')
  assert.match(url.pathname, /^\/portfolio_test_[a-z0-9_]+$/)
  return url.toString()
}

test('preserves bilingual contents, relations and identifiers in MySQL', async () => {
  const prisma = new PrismaClient({ adapter: new PrismaMariaDb(testDatabaseUrl()) })
  const suffix = randomUUID()
  const rollback = new Error('roll back test data')
  try {
    await assert.rejects(prisma.$transaction(async (tx) => {
      const userId = randomUUID()
      const user = await tx.user.create({ data: { id: userId, email: `${suffix}@example.invalid`, password: 'fixture' } })
      assert.equal(user.id, userId)

      const content = '# Étude de cas 🚀\n' + 'Détail du contenu. '.repeat(5_000)
      const article = await tx.article.create({
        data: {
          status: 'PUBLISHED',
          image: '/uploads/fixture.png',
          translations: { create: [
            { locale: 'fr', slug: `elan-${suffix}`, title: 'Élan', description: 'Résumé', content },
            { locale: 'en', slug: `elan-${suffix}`, title: 'Momentum', description: 'Summary', content: 'English content' },
          ] },
          tags: { create: { name: `Tag ${suffix}`, slug: `tag-${suffix}` } },
        },
        include: { translations: true, tags: true },
      })
      assert.equal(article.image, '/uploads/fixture.png')
      assert.equal(article.translations.find(item => item.locale === 'fr').content, content)
      assert.equal(article.translations.find(item => item.locale === 'en').content, 'English content')
      assert.equal(article.tags.length, 1)
      await assert.rejects(tx.articleTranslation.create({
        data: { articleId: article.id, locale: 'fr', slug: `another-${suffix}`, title: 'Duplicate', description: '', content: '' },
      }), { code: 'P2002' })
      await assert.rejects(tx.article.create({
        data: { translations: { create: { locale: 'fr', slug: `elan-${suffix}`, title: 'Duplicate', description: '', content: '' } } },
      }), { code: 'P2002' })
      await tx.article.create({
        data: { translations: { create: { locale: 'fr', slug: `Élan-${suffix}`, title: 'Distinct slug', description: '', content: '' } } },
      })

      const project = await tx.project.create({
        data: {
          year: '2026',
          dur: '3m',
          technologies: { create: { name: `Technology ${suffix}`, slug: `technology-${suffix}` } },
          translations: { create: {
            locale: 'fr', slug: `projet-${suffix}`, title: 'Projet', description: 'Description',
            content, outcome: 'Résultat', durationLabel: '3 mois',
          } },
        },
        include: { translations: true, technologies: true },
      })
      assert.equal(project.translations[0].content, content)
      assert.equal(project.technologies.length, 1)
      throw rollback
    }, { timeout: 30000 }), error => error === rollback)
  } finally {
    await prisma.$disconnect()
  }
})

test('checks readiness and authenticates from a bcrypt hash stored in MySQL', async (t) => {
  const configuredUrl = process.env.DATABASE_URL
  const configuredSecret = process.env.JWT_SECRET
  process.env.DATABASE_URL = testDatabaseUrl()
  process.env.JWT_SECRET = randomUUID()
  t.after(() => {
    if (configuredUrl === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = configuredUrl
    if (configuredSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = configuredSecret
  })

  const app = await createApp()
  t.after(() => app.close())
  await app.listen(0, '127.0.0.1')

  const response = await fetch(new URL('/api/health/ready', await app.getUrl()))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { status: 'ok' })

  const db = app.get(DatabaseService).getClient()
  const id = randomUUID()
  const email = id + '@example.invalid'
  const password = 'fixture password'
  await db.user.create({ data: { id, email, password: await bcrypt.hash(password, 4) } })
  try {
    const login = await fetch(new URL('/api/auth/login', await app.getUrl()), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    assert.equal(login.status, 200)
    assert.deepEqual(await login.json(), { user: { id, email } })
    assert.match(login.headers.get('set-cookie'), /^auth_token=.+HttpOnly/)
  } finally {
    await db.user.delete({ where: { id } })
  }
})
