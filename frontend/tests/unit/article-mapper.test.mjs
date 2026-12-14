import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  calculateReadTime,
  computeStableArticleIndex,
  extractTOC,
  formatArticleDate,
  getArticleTag,
  mapArticleToViewModel,
} from '../../../shared/utils/article-mapper.ts'

const bilingualArticleFixture = {
  id: '86bd9918-1d06-4413-8fc3-218376666942',
  image: '/uploads/nuxt-architecture.webp',
  status: 'PUBLISHED',
  publishedAt: '2026-05-15T12:00:00.000Z',
  createdAt: '2026-05-01T08:00:00.000Z',
  updatedAt: '2026-05-15T12:00:00.000Z',
  translations: [
    {
      locale: 'fr',
      title: 'Architecture Nuxt 4 modulaire',
      slug: 'architecture-nuxt-4-modulaire',
      description: 'Découpage propre entre UI et logique isomorphe.',
      content: [
        '# Titre principal ignoré',
        '',
        '## Étape 1 : Préparation & cadrage',
        'Texte de cadrage.',
        '',
        '### Sous-section ignorée',
        '',
        '## Déploiement en production ! ',
      ].join('\n'),
    },
    {
      locale: 'en',
      title: 'Modular Nuxt 4 Architecture',
      slug: 'modular-nuxt-4-architecture',
      description: 'Clean separation between UI and isomorphic logic.',
      content: [
        '# Ignored main heading',
        '',
        '## Step 1: Scoping & setup',
        'Scoping body.',
        '',
        '## Production rollout',
      ].join('\n'),
    },
  ],
}

test('calculateReadTime formats minimum and multi-minute reading times per locale', () => {
  assert.equal(calculateReadTime('', 'fr'), '1 min')
  assert.equal(calculateReadTime('   ', 'en'), '1 min read')
  assert.equal(calculateReadTime('Bonjour tout le monde', 'fr'), '1 min')
  assert.equal(calculateReadTime('Hello world', 'en'), '1 min read')

  const fourHundredOneWords = Array.from({ length: 401 }, (_, i) => `word${i}`).join(' ')
  assert.equal(calculateReadTime(fourHundredOneWords, 'fr'), '3 min')
  assert.equal(calculateReadTime(fourHundredOneWords, 'en'), '3 min read')
})

test('extractTOC extracts only H2 headings with normalized kebab-case ids and trimmed labels', () => {
  const markdown = [
    '# H1 ignoré',
    '##   Étude & cadrage d’été !  ',
    'Paragraphe intermédiaire',
    '### H3 ignoré',
    '#### H4 ignoré',
    '## Architecture Technique 2026',
  ].join('\n')

  assert.deepEqual(extractTOC(markdown), [
    { id: 'etude-cadrage-dete', label: 'Étude & cadrage d’été !' },
    { id: 'architecture-technique-2026', label: 'Architecture Technique 2026' },
  ])

  assert.deepEqual(extractTOC('# Sans H2\n\n### Seulement H3\nTexte simple.'), [])
})

test('getArticleTag classifies strategy, tech, and general slugs in FR and EN', () => {
  assert.equal(getArticleTag('audit-blockchain-2026', 'fr'), 'STRATÉGIE')
  assert.equal(getArticleTag('project-estimate-guide', 'en'), 'STRATEGY')
  assert.equal(getArticleTag('cadrer-un-brief-client', 'fr'), 'STRATÉGIE')

  assert.equal(getArticleTag('migration-nuxt-4', 'fr'), 'TECH')
  assert.equal(getArticleTag('react-server-components', 'en'), 'TECH')

  assert.equal(getArticleTag('retour-experience-produit', 'fr'), 'GÉNÉRAL')
  assert.equal(getArticleTag('design-system-notes', 'en'), 'GENERAL')
})

test('formatArticleDate handles null values and formats ISO dates per locale', () => {
  assert.equal(formatArticleDate(null, 'fr'), '')
  assert.equal(formatArticleDate(null, 'en'), '')

  const frDate = formatArticleDate('2026-05-15T12:00:00.000Z', 'fr')
  assert.match(frDate, /2026/)
  assert.match(frDate.toLowerCase(), /mai/)

  const enDate = formatArticleDate('2026-05-15T12:00:00.000Z', 'en')
  assert.match(enDate, /2026/)
  assert.match(enDate, /May/)
})

test('computeStableArticleIndex produces a deterministic non-negative integer for a given article id', () => {
  const first = computeStableArticleIndex(bilingualArticleFixture.id)
  const second = computeStableArticleIndex(bilingualArticleFixture.id)

  assert.equal(typeof first, 'number')
  assert.equal(Number.isInteger(first), true)
  assert.equal(first >= 0, true)
  assert.equal(first, second)
})

test('mapArticleToViewModel selects requested locale, falls back to first translation, and cycles tones', () => {
  const frVm = mapArticleToViewModel(bilingualArticleFixture, 0, 'fr')
  assert.equal(frVm.id, bilingualArticleFixture.id)
  assert.equal(frVm.idx, 0)
  assert.equal(frVm.tone, 'warm')
  assert.equal(frVm.title, 'Architecture Nuxt 4 modulaire')
  assert.equal(frVm.slug, 'architecture-nuxt-4-modulaire')
  assert.equal(frVm.excerpt, 'Découpage propre entre UI et logique isomorphe.')
  assert.equal(frVm.tag, 'TECH')
  assert.equal(frVm.cover, '/uploads/nuxt-architecture.webp')
  assert.match(frVm.date.toLowerCase(), /mai/)
  assert.equal(frVm.read, '1 min')
  assert.equal(frVm.toc.length, 2)

  const enVm = mapArticleToViewModel(bilingualArticleFixture, 1, 'en')
  assert.equal(enVm.idx, 1)
  assert.equal(enVm.tone, 'cool')
  assert.equal(enVm.title, 'Modular Nuxt 4 Architecture')
  assert.equal(enVm.slug, 'modular-nuxt-4-architecture')
  assert.equal(enVm.tag, 'TECH')
  assert.match(enVm.date, /May/)
  assert.equal(enVm.read, '1 min read')

  const fallbackVm = mapArticleToViewModel(bilingualArticleFixture, 2, 'es')
  assert.equal(fallbackVm.tone, 'navy')
  assert.equal(fallbackVm.title, 'Architecture Nuxt 4 modulaire')
  assert.equal(fallbackVm.slug, 'architecture-nuxt-4-modulaire')

  const cycledVm = mapArticleToViewModel(bilingualArticleFixture, 3, 'fr')
  assert.equal(cycledVm.tone, 'warm')
})

test('mapArticleToViewModel safely handles empty translations and null image without throwing', () => {
  const emptyArticle = {
    id: 'article-fallback-id',
    image: null,
    status: 'DRAFT',
    publishedAt: null,
    createdAt: '2026-05-15T12:00:00.000Z',
    updatedAt: '2026-05-15T12:00:00.000Z',
    translations: [],
  }

  const stableIdx = computeStableArticleIndex(emptyArticle.id)
  const vm = mapArticleToViewModel(emptyArticle, stableIdx, 'fr')

  assert.equal(vm.id, 'article-fallback-id')
  assert.equal(vm.idx, stableIdx)
  assert.equal(vm.slug, 'article-fallback-id')
  assert.equal(vm.cover, 'seed-article-1.PNG')
  assert.equal(vm.title, '')
  assert.equal(vm.excerpt, '')
  assert.equal(vm.content, '')
  assert.deepEqual(vm.toc, [])
  assert.equal(['warm', 'cool', 'navy'].includes(vm.tone), true)
})
