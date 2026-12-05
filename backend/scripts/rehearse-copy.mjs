import { isDeepStrictEqual } from 'node:util'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { cp, lstat, mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { PrismaClient as Postgres } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient as Mysql } from '../dist/generated/prisma/client.js'

const models = ['user', 'article', 'project', 'tag', 'technology', 'articleTranslation', 'projectTranslation']
const joins = ['_ArticleToTag', '_ProjectToTechnology']
const tables = [...models, ...joins]
let step = 'configuration'

async function snapshot(tx, dialect) {
  const data = {}
  for (const model of models) data[model] = await tx[model].findMany()
  for (const table of joins) {
    const identifier = dialect === 'postgres' ? '"public"."' + table + '"' : '`' + table + '`'
    data[table] = await tx.$queryRawUnsafe('SELECT * FROM ' + identifier)
  }
  return data
}

function compare(table, source, target) {
  const key = row => row.id ?? JSON.stringify([row.A, row.B])
  const copies = new Map(target.map(row => [key(row), row]))
  let matchingIds = 0
  let matchingRows = 0
  for (const original of source) {
    const copy = copies.get(key(original))
    if (copy) matchingIds++
    if (isDeepStrictEqual(original, copy)) matchingRows++
  }
  return { table, postgres: source.length, mysql: target.length, matchingIds, matchingRows }
}

async function hash(path) {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(path)) digest.update(chunk)
  return digest.digest('hex')
}

async function verifyMedia(source, copy, references) {
  await cp(source, copy, { recursive: true, filter: async path => {
    if (basename(path) === '.gitkeep') return false
    if ((await lstat(path)).isSymbolicLink()) throw new Error('media symlink')
    return true
  } })
  const files = new Set()
  async function inventory(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      if (entry.name === '.gitkeep') continue
      const path = join(directory, entry.name)
      if (entry.isDirectory()) await inventory(path)
      else {
        const name = relative(source, path)
        if (!entry.isFile() || await hash(path) !== await hash(join(copy, name))) throw new Error('media mismatch')
        files.add(name)
      }
    }
  }
  await inventory(source)
  const local = references.filter(url => url.startsWith('/uploads/'))
  const missing = local.filter(url => !files.has(decodeURIComponent(new URL(url, 'http://localhost').pathname.slice(9))))
  return { files: files.size, coverReferences: references.length, localReferences: local.length, missing: missing.length }
}

async function run() {
  // Explicit endpoints only. A PostgreSQL repeatable-read snapshot is the logical copy.
  const pgUrl = new URL(process.env.PORTFOLIO_COPY_PG_URL)
  if (!['postgres:', 'postgresql:'].includes(pgUrl.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(pgUrl.hostname) || pgUrl.search) throw new Error('source')
  const targetUrl = process.env.PORTFOLIO_IMPORT_MYSQL_URL
  const socket = process.env.PORTFOLIO_COPY_MYSQL_SOCKET
  if (Boolean(targetUrl) === Boolean(socket)) throw new Error('choose one target')
  if (socket && !socket.startsWith('/')) throw new Error('target socket')
  if (targetUrl) {
    const url = new URL(targetUrl)
    if (url.protocol !== 'mysql:' || !/^\/[a-zA-Z0-9_]+$/.test(url.pathname)) throw new Error('target URL')
  }
  const pg = new Postgres({ adapter: new PrismaPg({ connectionString: pgUrl.toString(), options: '-c default_transaction_read_only=on' }) })
  const mysql = new Mysql({ adapter: new PrismaMariaDb(targetUrl || { socketPath: socket, user: 'root', database: 'portfolio_test_mig07', timezone: 'Z' }) })
  const temp = await mkdtemp(join(tmpdir(), 'portfolio-media-copy-'))
  const rollback = new Error('rollback rehearsal')
  try {
    step = 'lecture de la copie PostgreSQL'
    const data = await pg.$transaction(tx => snapshot(tx, 'postgres'), { isolationLevel: 'RepeatableRead', timeout: 120000 })
    step = 'copie et comparaison SHA-256 des médias'
    const mediaDir = process.env.PORTFOLIO_COPY_UPLOAD_DIR || fileURLToPath(new URL('../../public/uploads/', import.meta.url))
    const references = [...data.article, ...data.project].map(row => row.image).filter(Boolean)
    const media = await verifyMedia(resolve(mediaDir), join(temp, 'uploads'), references)
    if (media.missing) {
      step = 'résolution des URL /uploads/ sur la copie'
      throw new Error('missing files')
    }
    step = 'vérification de la cible MySQL vide'
    try {
      await mysql.$transaction(async tx => {
        const initial = await snapshot(tx, 'mysql')
        if (tables.some(table => initial[table].length)) throw new Error('target not empty')
        for (const model of models) {
          step = 'import ' + model
          for (let start = 0; start < data[model].length; start += 100) {
            await tx[model].createMany({ data: data[model].slice(start, start + 100) })
          }
        }
        for (const table of joins) {
          step = 'import ' + table
          for (const { A, B } of data[table]) {
            await tx.$executeRawUnsafe('INSERT INTO `' + table + '` (`A`, `B`) VALUES (?, ?)', A, B)
          }
        }
        step = 'relecture MySQL et comparaison'
        const target = await snapshot(tx, 'mysql')
        const comparison = tables.map(table => compare(table, data[table], target[table]))
        console.table(comparison)
        if (comparison.some(row => row.postgres !== row.mysql || row.postgres !== row.matchingRows)) throw new Error('difference')
        if (!targetUrl) throw rollback
      }, { isolationLevel: 'Serializable', timeout: 120000 })
    } catch (err) {
      if (err !== rollback) throw err
    }
    const translations = rows => ({ fr: rows.filter(row => row.locale === 'fr').length, en: rows.filter(row => row.locale === 'en').length })
    console.log(JSON.stringify({ articleTranslations: translations(data.articleTranslation), projectTranslations: translations(data.projectTranslation), media, mysqlRolledBack: !targetUrl }))
  } finally {
    await Promise.allSettled([pg.$disconnect(), mysql.$disconnect()])
    await rm(temp, { recursive: true, force: true })
  }
}

run().catch(() => {
  // Driver messages can contain row data or credentials.
  console.error('Échec de la répétition pendant la phase « ' + step + ' ».')
  process.exitCode = 1
})
