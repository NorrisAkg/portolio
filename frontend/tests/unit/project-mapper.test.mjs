import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  formatProjectTechString,
  mapProjectToViewModel,
} from '../../../shared/utils/project-mapper.ts'

const bilingualProjectFixture = {
  id: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  image: '/uploads/fintech-dashboard.webp',
  tone: 'navy',
  year: '2026',
  dur: '4m',
  githubUrl: 'https://github.com/example/fintech-dashboard',
  liveUrl: 'https://fintech.example.com',
  featured: true,
  status: 'PUBLISHED',
  publishedAt: '2026-04-10T10:00:00.000Z',
  createdAt: '2026-04-01T10:00:00.000Z',
  updatedAt: '2026-04-10T10:00:00.000Z',
  technologies: [
    { id: 't1', name: 'Nuxt 4', slug: 'nuxt-4', icon: null },
    { id: 't2', name: 'NestJS', slug: 'nestjs', icon: null },
    { id: 't3', name: 'MySQL', slug: 'mysql', icon: null },
  ],
  translations: [
    {
      locale: 'fr',
      title: 'Portail Client FinTech',
      slug: 'portail-client-fintech',
      description: 'Refonte complète du parcours de souscription B2B.',
      content: 'Étude de cas détaillée FR.',
      outcome: '+38 % de conversion validée',
      durationLabel: '4 mois',
    },
    {
      locale: 'en',
      title: 'FinTech Client Portal',
      slug: 'fintech-client-portal',
      description: 'End-to-end redesign of the B2B onboarding flow.',
      content: 'Detailed EN case study.',
      outcome: '+38% verified conversion',
      durationLabel: '4 months',
    },
  ],
}

test('formatProjectTechString joins technology names with middle dot or falls back to Web', () => {
  assert.equal(
    formatProjectTechString(bilingualProjectFixture.technologies),
    'Nuxt 4 · NestJS · MySQL',
  )
  assert.equal(formatProjectTechString([]), 'Web')
  assert.equal(formatProjectTechString(undefined), 'Web')
})

test('mapProjectToViewModel selects requested locale, builds bullets, maps image label, and falls back to first translation', () => {
  const frVm = mapProjectToViewModel(bilingualProjectFixture, 'fr')
  assert.equal(frVm.id, bilingualProjectFixture.id)
  assert.equal(frVm.name, 'Portail Client FinTech')
  assert.equal(frVm.slug, 'portail-client-fintech')
  assert.equal(frVm.problem, 'Refonte complète du parcours de souscription B2B.')
  assert.equal(frVm.year, '2026')
  assert.equal(frVm.dur, '4m')
  assert.equal(frVm.tone, 'navy')
  assert.equal(frVm.label, '/uploads/fintech-dashboard.webp')
  assert.equal(frVm.githubUrl, 'https://github.com/example/fintech-dashboard')
  assert.equal(frVm.liveUrl, 'https://fintech.example.com')
  assert.equal(frVm.featured, true)
  assert.equal(frVm.status, 'PUBLISHED')
  assert.deepEqual(frVm.bullets, [
    ['TECH', 'Nuxt 4 · NestJS · MySQL'],
    ['OUTCOME', '+38 % de conversion validée'],
    ['DURATION', '4 mois'],
  ])

  const enVm = mapProjectToViewModel(bilingualProjectFixture, 'en')
  assert.equal(enVm.name, 'FinTech Client Portal')
  assert.equal(enVm.slug, 'fintech-client-portal')
  assert.equal(enVm.problem, 'End-to-end redesign of the B2B onboarding flow.')
  assert.deepEqual(enVm.bullets, [
    ['TECH', 'Nuxt 4 · NestJS · MySQL'],
    ['OUTCOME', '+38% verified conversion'],
    ['DURATION', '4 months'],
  ])

  const fallbackVm = mapProjectToViewModel(bilingualProjectFixture, 'de')
  assert.equal(fallbackVm.name, 'Portail Client FinTech')
  assert.equal(fallbackVm.slug, 'portail-client-fintech')
})

test('mapProjectToViewModel safely handles empty translations, empty technologies, and null image', () => {
  const minimalProject = {
    id: 'project-empty-id',
    image: null,
    tone: 'cool',
    year: '2025',
    dur: '2m',
    githubUrl: null,
    liveUrl: null,
    featured: false,
    status: 'DRAFT',
    publishedAt: null,
    createdAt: '2025-01-01T00:00:00.000Z',
    updatedAt: '2025-01-01T00:00:00.000Z',
    translations: [],
    technologies: [],
  }

  const vm = mapProjectToViewModel(minimalProject, 'fr')
  assert.equal(vm.id, 'project-empty-id')
  assert.equal(vm.name, '')
  assert.equal(vm.slug, '')
  assert.equal(vm.problem, '')
  assert.equal(vm.label, undefined)
  assert.equal(vm.tone, 'cool')
  assert.equal(vm.status, 'DRAFT')
  assert.deepEqual(vm.bullets, [
    ['TECH', 'Web'],
    ['OUTCOME', ''],
    ['DURATION', ''],
  ])
})
