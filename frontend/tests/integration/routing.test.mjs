import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { request } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkContact } from './smtp-fixture.mjs'
import bcrypt from 'bcryptjs'
import { createApp } from '../../../backend/dist/app.js'
import { ProjectStore } from '../../../backend/dist/projects/project-store.js'
import { ArticleStore } from '../../../backend/dist/articles/article-store.js'
import { AuthAccounts } from '../../../backend/dist/auth/auth-accounts.js'

function send(socketPath, path, options = {}) {
  return new Promise((resolve, reject) => {
    const req = request({ socketPath, path, method: options.method, headers: options.headers }, async (res) => {
      try {
        const chunks = []
        for await (const chunk of res) chunks.push(chunk)
        resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(chunks), body: Buffer.concat(chunks).toString('utf8') })
      } catch (error) {
        reject(error)
      }
    })
    req.on('error', reject)
    req.end(options.body)
  })
}

const markdownFixtureBody = [
  '## Étape 1 : Cadrage',
  '',
  '### Sous-titre',
  '',
  '## Bilan',
  '## Bilan',
  '## Bilan 2',
  '',
  'Texte **gras**, *italique*, `code-inline`, [Doc](https://example.com/docs) et [Piège](javascript:alert(1))',
  'Voir [Guide](https://example.com/guide_(nuxt)).',
  '',
  '```ts',
  'const x = 1',
  '```',
  '',
  '> Citation clé',
  '',
  '- Point A',
  '',
  '3. Étape trois',
  '4. Étape quatre',
  '',
  '<script>window.__xss = true</script><img src=x onerror="alert(1)">',
].join('\n')

const article = {
  id: '86bd9918-1d06-4413-8fc3-218376666942',
  createdAt: '2026-01-01T00:00:00.000Z',
  status: 'PUBLISHED',
  translations: [
    { locale: 'fr', title: 'Article témoin SSR', slug: 'article-temoin-ssr', content: `Contenu témoin\n\n${markdownFixtureBody}` },
    { locale: 'en', title: 'SSR fixture article', slug: 'ssr-fixture-article', content: `Fixture content\n\n${markdownFixtureBody}` },
  ],
}

test('Nuxt logs in and out with Nest and forwards the admin session during SSR', { timeout: 20_000 }, async (t) => {
  const previousSecret = process.env.JWT_SECRET
  process.env.JWT_SECRET = 'fixture-only-ssr-signing-key'
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET
    else process.env.JWT_SECRET = previousSecret
  })
  const user = { id: 'existing-account', email: 'admin@example.invalid' }
  const password = 'fixture password'
  const stored = { ...user, password: bcrypt.hashSync(password, 4) }
  const dir = await mkdtemp(join(tmpdir(), 'portfolio-routing-'))
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGMQaPgPAAIzAZDtHsO2AAAAAElFTkSuQmCC', 'base64')
  const uploads = join(dir, 'uploads')
  await mkdir(uploads)
  await writeFile(join(uploads, 'existing.png'), png)
  process.env.UPLOAD_DIR = uploads
  t.after(() => { delete process.env.UPLOAD_DIR })
  article.image = '/uploads/existing.png'
  const nest = await createApp()
  t.after(() => nest.close())
  const accounts = nest.get(AuthAccounts)
  t.mock.method(accounts, 'findByEmail', async (email) => email === user.email ? stored : null)
  t.mock.method(accounts, 'findById', async (id) => id === user.id ? user : null)
  t.mock.method(nest.get(ArticleStore), 'list', async ({ page, limit }) => ({
    data: [article], meta: { total: 1, page, limit, totalPages: 1 },
  }))
  t.mock.method(nest.get(ArticleStore), 'detail', async () => article)
  t.mock.method(nest.get(ArticleStore), 'update', async (_id, patch) => Object.assign(article, patch))
  const projects = nest.get(ProjectStore)
  const technologies = [{ id: 'tech', name: 'SSR technology', slug: 'tech', icon: null }]
  t.mock.method(projects, 'technologies', async () => technologies)
  const projectList = t.mock.method(projects, 'list', async () => [{
    id: 'project', year: '2026', dur: '1m', tone: 'cool', featured: true, status: 'PUBLISHED',
    technologies, translations: [
      { locale: 'fr', title: 'Projet témoin SSR', slug: 'projet', description: 'Projet' },
      { locale: 'en', title: 'SSR fixture project', slug: 'project', description: 'Project' },
    ],
  }])
  await nest.listen(0, '127.0.0.1')

  const socket = join(dir, 'frontend.sock')
  const app = spawn(process.execPath, ['.output/server/index.mjs'], {
    env: {
      ...process.env,
      NITRO_UNIX_SOCKET: socket,
      NUXT_NEST_ORIGIN: await nest.getUrl(),
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const exit = once(app, 'exit')
  t.after(async () => {
    app.kill()
    await exit
    await rm(dir, { recursive: true, force: true })
  })
  await Promise.race([
    once(app.stdout, 'data'),
    exit.then(([code]) => { throw new Error(`Nuxt exited before starting: ${code}`) }),
  ])

  assert.equal((await send(socket, '/api/route-inconnue')).status, 404)

  const health = await send(socket, '/api/health')
  assert.equal(health.status, 200)
  assert.deepEqual(JSON.parse(health.body), { status: 'ok' })

  for (const [path, title] of [['/', 'Article témoin SSR'], ['/en', 'SSR fixture article']]) {
    const home = await send(socket, path)
    assert.equal(home.status, 200)
    assert.ok(home.body.includes(title), `missing SSR title on ${path}`)
  }

  const catalogue = await send(socket, '/api/technologies')
  assert.deepEqual(JSON.parse(catalogue.body), technologies)
  for (const [path, title] of [['/projects', 'Projet témoin SSR'], ['/en/projects', 'SSR fixture project']]) {
    const page = await send(socket, path)
    assert.equal(page.status, 200)
    assert.ok(page.body.includes(title))
  }

  for (const blogPath of ['/blog/article-temoin-ssr', '/en/blog/ssr-fixture-article']) {
    const blogPage = await send(socket, blogPath)
    assert.equal(blogPage.status, 200, `expected 200 on ${blogPath}`)
    assert.match(blogPage.body, /<h2\b[^>]*\bid="etape-1-cadrage"[^>]*>/, `expected anchored <h2> on ${blogPath}`)
    assert.match(blogPage.body, /<h3\b[^>]*>/, `expected <h3> on ${blogPath}`)
    assert.match(blogPage.body, /<strong\b[^>]*>gras<\/strong>/, `expected <strong>gras</strong> on ${blogPath}`)
    assert.match(blogPage.body, /<em\b[^>]*>italique<\/em>/, `expected <em>italique</em> on ${blogPath}`)
    assert.match(blogPage.body, /<code\b[^>]*>code-inline<\/code>/, `expected <code>code-inline</code> on ${blogPath}`)
    assert.match(blogPage.body, /<pre\b/, `expected <pre> code block on ${blogPath}`)
    assert.match(blogPage.body, /<blockquote\b[^>]*>/, `expected <blockquote> on ${blogPath}`)
    assert.match(blogPage.body, /<ul\b[^>]*>/, `expected <ul> on ${blogPath}`)
    assert.match(blogPage.body, /<ol\b[^>]*\bstart="3"[^>]*><li>Étape trois<\/li><li>Étape quatre<\/li><\/ol>/)
    assert.match(blogPage.body, /<a\b[^>]*\bhref="https:\/\/example\.com\/guide_\(nuxt\)"[^>]*>Guide<\/a>\./)
    const headingIds = [...blogPage.body.matchAll(/<h2\b[^>]*\bid="(bilan[^"]*)"[^>]*>/g)].map(match => match[1])
    const tocIds = [...blogPage.body.matchAll(/<a\b[^>]*\bhref="#(bilan[^"]*)"[^>]*>/g)].map(match => match[1])
    assert.equal(new Set(headingIds).size, 3, `expected three distinct Bilan anchors on ${blogPath}`)
    assert.deepEqual(tocIds, headingIds)
    assert.match(
      blogPage.body,
      /<a\b[^>]*\bhref="https:\/\/example\.com\/docs"[^>]*\brel="noopener noreferrer"|<a\b[^>]*\brel="noopener noreferrer"[^>]*\bhref="https:\/\/example\.com\/docs"/,
      `expected external link with rel="noopener noreferrer" on ${blogPath}`,
    )
    assert.equal(blogPage.body.includes('<script>window.__xss'), false, `raw <script> must be escaped on ${blogPath}`)
    assert.doesNotMatch(blogPage.body, /<img\b[^>]*\bonerror="alert\(1\)"/i, `unescaped onerror attribute must not appear on ${blogPath}`)
    assert.equal(blogPage.body.includes('onerror="alert(1)"'), false, `unescaped onerror="alert(1)" must not appear on ${blogPath}`)
    assert.equal(blogPage.body.toLowerCase().includes('href="javascript:'), false, `javascript: href must be neutralized on ${blogPath}`)
  }

  await t.test('contact through Nuxt delivers to simulated SMTP and reports failure', async t => {
    await checkContact(t, payload => send(socket, '/api/contact', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload),
    }))
  })

  const json = JSON.stringify({ email: user.email, password })
  const login = await send(socket, '/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(json) },
    body: json,
  })
  assert.equal(login.status, 200)
  assert.deepEqual(JSON.parse(login.body), { user })
  assert.equal(login.headers['cache-control'], 'no-store')
  assert.match(login.headers['set-cookie'][0], /; HttpOnly; SameSite=Lax/)
  const cookie = login.headers['set-cookie'][0].split(';')[0]

  const session = await send(socket, '/api/auth/me', { headers: { cookie } })
  assert.equal(session.status, 200)
  assert.deepEqual(JSON.parse(session.body), user)

  const demoCredentialsPattern = /admin@portfolio|portfolio\.local|admin123|password123|seed\s*dev/i
  for (const loginPath of ['/admin/login', '/en/admin/login']) {
    const loginPage = await send(socket, loginPath)
    assert.equal(loginPage.status, 200)
    assert.match(loginPage.body, /method="post"/)
    assert.match(loginPage.body, /type="email"/)
    assert.match(loginPage.body, /type="password"/)
    assert.match(loginPage.body, /autocomplete="username"/)
    assert.match(loginPage.body, /autocomplete="current-password"/)
    assert.doesNotMatch(loginPage.body, demoCredentialsPattern)

    if (loginPath === '/admin/login') {
      const assetUrls = [...new Set(loginPage.body.match(/\/_nuxt\/[^"']+\.js/g) ?? [])]
      assert.ok(assetUrls.length > 0, 'expected at least one /_nuxt/*.js client chunk on /admin/login')
      for (const assetUrl of assetUrls) {
        const chunk = await send(socket, assetUrl)
        assert.equal(chunk.status, 200, `expected 200 for client asset ${assetUrl}`)
        assert.doesNotMatch(chunk.body, demoCredentialsPattern, `unexpected demo credentials in ${assetUrl}`)
      }
    }
  }

  for (const localePrefix of ['', '/en']) {
    const admin = `${localePrefix}/admin`
    const guest = await send(socket, admin)
    assert.equal(guest.status, 302)
    assert.equal(guest.headers.location, `${admin}/login`)
    const authenticated = await send(socket, `${admin}/login`, { headers: { cookie } })
    assert.equal(authenticated.status, 302)
    assert.equal(authenticated.headers.location, admin)
    assert.equal((await send(socket, admin, { headers: { cookie } })).status, 200)
  }
  assert.equal(projectList.mock.calls.filter(call => call.arguments[0].status === 'DRAFT').length, 2)
  const invalid = await send(socket, '/admin', { headers: { cookie: 'auth_token=invalid' } })
  assert.equal(invalid.headers.location, '/admin/login')
  assert.match(invalid.headers['set-cookie'][0], /^auth_token=; Path=\/; Max-Age=0/)
  assert.equal(invalid.headers['cache-control'], 'private, no-store')

  const type = 'multipart/form-data; boundary=fixture'
  const multipart = (bytes) => Buffer.concat([
    Buffer.from('--fixture\r\nContent-Disposition: form-data; name="file"; filename="cover.png"\r\nContent-Type: image/png\r\n\r\n'),
    bytes, Buffer.from('\r\n--fixture--\r\n'),
  ])
  const upload = (bytes, session) => send(socket, '/api/upload', {
    method: 'POST', headers: { 'content-type': type, ...(session && { cookie: session }) }, body: multipart(bytes),
  })
  assert.equal((await upload(png)).status, 401)
  assert.equal((await upload(Buffer.from('invalid image'), cookie)).status, 400)
  assert.equal((await upload(Buffer.alloc(10 * 1024 * 1024 + 1), cookie)).status, 413)
  const result = await upload(png, cookie)
  assert.equal(result.status, 200)
  const saved = JSON.parse(result.body)
  assert.equal(saved.mimeType, 'image/png')
  assert.equal(saved.size, png.length)
  assert.match(saved.filename, /^[\w-]+\.png$/)
  assert.equal(saved.url, `/uploads/${saved.filename}`)
  for (const path of ['/uploads/existing.png', saved.url]) {
    const updated = await send(socket, `/api/articles/${article.id}`, {
      method: 'PATCH', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ image: path }),
    })
    assert.equal(updated.status, 200)
    const home = await send(socket, '/blog/article-temoin-ssr')
    assert.equal(home.status, 200)
    assert.ok(home.body.includes(`src="${path}"`), 'cover rendered during SSR')
    const image = await send(socket, path)
    assert.equal(image.status, 200)
    assert.equal(image.headers['content-type'], 'image/png')
    assert.deepEqual(image.bytes, png)
  }

  const logout = await send(socket, '/api/auth/logout', { method: 'POST', headers: { cookie } })
  assert.equal(logout.status, 200)
  assert.deepEqual(JSON.parse(logout.body), { success: true })
  assert.match(logout.headers['set-cookie'][0], /^auth_token=; Path=\/; Max-Age=0/)
  assert.equal(JSON.parse((await send(socket, '/api/auth/me')).body), null)
  assert.equal((await send(socket, '/admin')).headers.location, '/admin/login')
})
