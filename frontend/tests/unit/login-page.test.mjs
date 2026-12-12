import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'

const loginPagePath = resolve(import.meta.dirname, '../../app/pages/admin/login.vue')
const loginPageSource = readFileSync(loginPagePath, 'utf8')
const demoCredentialsPattern = /admin@portfolio|portfolio\.local|admin123|password123|seed\s*dev|demo@/i

function extractTag(source, tagPattern, description) {
  const match = source.match(tagPattern)
  assert.ok(match, `Expected to find ${description} in login.vue`)
  return match[0]
}

test('does not expose seed or demo credentials anywhere in login.vue (S1-02)', () => {
  assert.doesNotMatch(
    loginPageSource,
    demoCredentialsPattern,
    'Expected login.vue to contain zero demo or seed credentials',
  )
})

test('protects the login form against pre-hydration GET credential leaks (S1-02)', () => {
  const formTag = extractTag(loginPageSource, /<form\b[^>]*>/, '<form> opening tag')
  assert.match(formTag, /\bmethod="post"/, 'Expected <form> to specify method="post"')
  assert.match(formTag, /@submit\.prevent="handleLogin"/, 'Expected <form> to bind @submit.prevent="handleLogin"')
})

test('preserves accessible and autofill-friendly email and password inputs (S1-02)', () => {
  const emailInputTag = extractTag(loginPageSource, /<input\b[^>]*\bid="email"[^>]*>/, 'email <input> tag')
  assert.match(emailInputTag, /\btype="email"/, 'Expected email input to have type="email"')
  assert.match(emailInputTag, /\bname="email"/, 'Expected email input to have name="email"')
  assert.match(emailInputTag, /\bautocomplete="username"/, 'Expected email input to have autocomplete="username"')
  assert.match(emailInputTag, /\brequired\b/, 'Expected email input to be required')

  const passwordInputTag = extractTag(loginPageSource, /<input\b[^>]*\bid="password"[^>]*>/, 'password <input> tag')
  assert.match(passwordInputTag, /\btype="password"/, 'Expected password input to have type="password"')
  assert.match(passwordInputTag, /\bname="password"/, 'Expected password input to have name="password"')
  assert.match(passwordInputTag, /\bautocomplete="current-password"/, 'Expected password input to have autocomplete="current-password"')
  assert.match(passwordInputTag, /\brequired\b/, 'Expected password input to be required')
})

test('preserves login form loading state and error alert role (S1-02)', () => {
  const submitButtonTag = extractTag(loginPageSource, /<button\b[^>]*\btype="submit"[^>]*>/, 'submit <button> tag')
  assert.match(submitButtonTag, /:disabled="loading"/, 'Expected submit button to bind :disabled="loading"')

  const errorAlertTag = extractTag(loginPageSource, /<div\b[^>]*\bv-if="errorMsg"[^>]*>/, 'errorMsg alert <div> tag')
  assert.match(errorAlertTag, /\brole="alert"/, 'Expected errorMsg container to declare role="alert"')
})
