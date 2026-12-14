import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { createInterface } from 'node:readline'

// Minimal SMTP receiver for the contact form. All mail stays in this process.
export async function checkContact(t, post) {
  const messages = []
  const recipients = []
  let rejectDelivery = false
  const smtp = createServer(socket => {
    const lines = createInterface({ input: socket, crlfDelay: Infinity })
    let data
    const reply = line => socket.write(line + '\r\n')
    reply('220 localhost')
    lines.on('line', line => {
      if (data) {
        if (line !== '.') return data.push(line)
        messages.push(data.join('\n'))
        data = undefined
        return reply('250 delivered')
      }
      if (line.startsWith('EHLO ')) return reply('250-localhost\r\n250 AUTH PLAIN')
      if (line.startsWith('AUTH PLAIN ')) return reply('235 authenticated')
      if (line.startsWith('MAIL FROM:')) return reply('250 ok')
      if (line.startsWith('RCPT TO:')) {
        recipients.push(line)
        return reply(rejectDelivery ? '550 fixture rejection' : '250 ok')
      }
      if (line === 'DATA') {
        data = []
        return reply('354 continue')
      }
      if (line === 'QUIT') return socket.end('221 bye\r\n')
      reply('502 unsupported')
    })
  })
  smtp.listen(0, '127.0.0.1')
  await once(smtp, 'listening')
  t.after(() => new Promise(resolve => smtp.close(resolve)))

  const settings = {
    SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.address().port), SMTP_USER: 'fixture',
    SMTP_PASS: 'fixture', CONTACT_EMAIL: 'inbox@example.invalid', SMTP_FROM: 'fixture@example.invalid',
  }
  const previous = Object.fromEntries(Object.keys(settings).map(key => [key, process.env[key]]))
  Object.assign(process.env, settings)
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  })

  const payload = { name: 'Ada', email: 'ada@example.invalid', message: 'Hello <b>portfolio</b>' }
  assert.equal((await post({ ...payload, email: 'invalid' })).status, 400)
  const delivered = await post(payload)
  assert.equal(delivered.status, 200)
  assert.deepEqual(JSON.parse(delivered.body), { success: true, sent: true })
  assert.deepEqual(recipients, ['RCPT TO:<inbox@example.invalid>'])
  assert.equal(messages.length, 1)
  assert.match(messages[0], /Reply-To: ada@example.invalid/i)
  assert.match(messages[0], /Content-Type: text\/plain/i)
  assert.ok(messages[0].includes(payload.message))

  rejectDelivery = true
  const rejected = await post(payload)
  assert.equal(rejected.status, 503)
  assert.ok(!rejected.body.includes('fixture rejection'))
  delete process.env.SMTP_HOST
  const unconfigured = await post(payload)
  assert.equal(unconfigured.status, 200)
  assert.equal(JSON.parse(unconfigured.body).sent, false)
  assert.equal(messages.length, 1)
}
