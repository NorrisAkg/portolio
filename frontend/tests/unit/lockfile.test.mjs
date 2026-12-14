import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'

const repoRoot = resolve(import.meta.dirname, '../../..')

test('keeps pnpm-lock.yaml as the sole lockfile at the repository root (S2-06)', () => {
  assert.equal(
    existsSync(resolve(repoRoot, 'pnpm-lock.yaml')),
    true,
    'Expected pnpm-lock.yaml to exist at repository root',
  )
  assert.equal(
    existsSync(resolve(repoRoot, 'package-lock.json')),
    false,
    'Expected package-lock.json to be removed from repository root',
  )
})
