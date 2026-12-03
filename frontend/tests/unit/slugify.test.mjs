import assert from 'node:assert/strict'
import { test } from 'node:test'
import { slugify } from '../../../shared/utils/slugify.ts'

test('normalizes accents and punctuation in a French title', () => {
  assert.equal(slugify('  Étude : Création d’été  '), 'etude-creation-dete')
})

test('normalizes an English project title with separators', () => {
  assert.equal(slugify(' Design & Development -- Case Study! '), 'design-and-development-case-study')
})

test('returns an empty slug when no word characters remain', () => {
  assert.equal(slugify('  !!!  '), '')
})
