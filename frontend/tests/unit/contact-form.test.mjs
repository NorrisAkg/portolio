import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import ts from 'typescript'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { submitContactForm } from '../../../shared/utils/contact-form.ts'

const contactSectionPath = resolve(import.meta.dirname, '../../app/components/ContactSection.vue')
const frLocalePath = resolve(import.meta.dirname, '../../i18n/locales/fr.json')
const enLocalePath = resolve(import.meta.dirname, '../../i18n/locales/en.json')

test('submitContactForm clears draft on { sent: true } and preserves user draft on failure or rejection (S1-06)', async () => {
  const initialDraft = {
    name: 'Alice',
    email: 'alice@example.com',
    message: 'Bonjour',
  }

  const onSent = await submitContactForm(initialDraft, async (payload) => {
    assert.deepEqual(payload, initialDraft)
    return { sent: true }
  })
  assert.deepEqual(onSent, {
    feedback: 'sent',
    draft: { name: '', email: '', message: '' },
  })
  assert.deepEqual(initialDraft, {
    name: 'Alice',
    email: 'alice@example.com',
    message: 'Bonjour',
  }, 'submitContactForm must not mutate the input draft')

  const onUnsent = await submitContactForm(initialDraft, async () => ({ sent: false }))
  assert.deepEqual(onUnsent, {
    feedback: 'failed',
    draft: { name: 'Alice', email: 'alice@example.com', message: 'Bonjour' },
  })

  const onRejected = await submitContactForm(initialDraft, async () => {
    throw new Error('SMTP gateway unreachable')
  })
  assert.deepEqual(onRejected, {
    feedback: 'failed',
    draft: { name: 'Alice', email: 'alice@example.com', message: 'Bonjour' },
  })
})

function setupContactSection(fetch) {
  const { descriptor } = parse(readFileSync(contactSectionPath, 'utf8'))
  const { content } = compileScript(descriptor, { id: 'contact-section' })
  const { outputText } = ts.transpileModule(content, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  })
  const exports = {}
  const imports = { vue, '#shared/utils/contact-form': { submitContactForm } }
  const evaluate = new Function('require', 'exports', 'ref', '$fetch', outputText)
  evaluate(name => imports[name], exports, vue.ref, fetch)
  return exports.default.setup({}, { expose() {} })
}

for (const outcome of ['sent', 'failed', 'rejected']) {
  test(`ContactSection preserves edits made during an in-flight request (${outcome})`, async () => {
    const { promise, resolve, reject } = Promise.withResolvers()
    const payloads = []
    const form = setupContactSection((_path, options) => {
      payloads.push(options.body)
      return promise
    })
    form.name.value = 'Alice'
    form.email.value = 'alice@example.com'
    form.message.value = 'Texte envoyé'

    const submission = form.handleSubmit()
    form.message.value = 'Texte modifié pendant l’envoi'
    await form.handleSubmit()
    assert.deepEqual(payloads, [{ name: 'Alice', email: 'alice@example.com', message: 'Texte envoyé' }])

    if (outcome === 'rejected') reject(new Error('Connection interrupted'))
    else resolve({ sent: outcome === 'sent' })
    await submission

    assert.equal(form.name.value, 'Alice')
    assert.equal(form.email.value, 'alice@example.com')
    assert.equal(form.message.value, 'Texte modifié pendant l’envoi')
    assert.equal(form.feedback.value, outcome === 'sent' ? 'sent' : 'failed')
    assert.equal(form.submitting.value, false)
  })
}

test('ContactSection clears an unchanged draft after a successful request', async () => {
  const form = setupContactSection(async () => ({ sent: true }))
  form.name.value = 'Alice'
  form.email.value = 'alice@example.com'
  form.message.value = 'Bonjour'

  await form.handleSubmit()

  assert.deepEqual([form.name.value, form.email.value, form.message.value], ['', '', ''])
  assert.equal(form.feedback.value, 'sent')
})

test('ContactSection.vue protects form with method="post", uses contact.sent/contact.failed, and distinguishes alert vs status roles (S1-06)', () => {
  const contactSource = readFileSync(contactSectionPath, 'utf8')

  const formMatch = contactSource.match(/<form\b[^>]*>/)
  assert.ok(formMatch, 'Expected <form> opening tag in ContactSection.vue')
  assert.match(formMatch[0], /\bmethod="post"/, 'Expected <form> in ContactSection.vue to declare method="post"')

  assert.match(contactSource, /contact\.sent/, 'Expected ContactSection.vue to reference contact.sent i18n key')
  assert.match(contactSource, /contact\.failed/, 'Expected ContactSection.vue to reference contact.failed i18n key')
  assert.match(contactSource, /\balert\b/, 'Expected ContactSection.vue to expose an alert role for failure feedback')
  assert.match(contactSource, /\bstatus\b/, 'Expected ContactSection.vue to expose a status role for sent feedback')
})

test('bilingual locale files define non-empty, distinct contact.sent and contact.failed messages in FR and EN (S1-06)', () => {
  const fr = JSON.parse(readFileSync(frLocalePath, 'utf8'))
  const en = JSON.parse(readFileSync(enLocalePath, 'utf8'))

  assert.equal(typeof fr.contact?.sent, 'string')
  assert.equal(typeof fr.contact?.failed, 'string')
  assert.ok(fr.contact.sent.trim().length > 0, 'fr.contact.sent must not be empty')
  assert.ok(fr.contact.failed.trim().length > 0, 'fr.contact.failed must not be empty')
  assert.notEqual(fr.contact.sent, fr.contact.failed, 'fr.contact.sent and fr.contact.failed must be distinct')

  assert.equal(typeof en.contact?.sent, 'string')
  assert.equal(typeof en.contact?.failed, 'string')
  assert.ok(en.contact.sent.trim().length > 0, 'en.contact.sent must not be empty')
  assert.ok(en.contact.failed.trim().length > 0, 'en.contact.failed must not be empty')
  assert.notEqual(en.contact.sent, en.contact.failed, 'en.contact.sent and en.contact.failed must be distinct')

  assert.notEqual(fr.contact.sent, en.contact.sent, 'FR and EN contact.sent translations must be distinct')
  assert.notEqual(fr.contact.failed, en.contact.failed, 'FR and EN contact.failed translations must be distinct')
})
