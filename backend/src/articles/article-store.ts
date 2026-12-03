import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { PrismaClient as PostgresClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { DatabaseService } from '../database.service.js'
import { z } from 'zod'

const translation = z.object({
  locale: z.string().min(2).max(5), title: z.string().min(1), slug: z.string().min(1),
  description: z.string(), content: z.string(),
})
const translations = z.array(translation).min(1).refine(rows => new Set(rows.map(row => row.locale)).size === rows.length)
export const createBody = z.object({ image: z.url().nullable().optional(), translations })
export const patchBody = createBody.partial().extend({ translations: z.union([translations, z.tuple([])]).optional() })
export const listQuery = z.object({
  status: z.enum(['PUBLISHED', 'DRAFT']).default('PUBLISHED'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
})
export const batchBody = z.object({ ids: z.array(z.string().min(1)).min(1), action: z.enum(['publish', 'unpublish', 'delete']) })
type Action = z.infer<typeof batchBody>['action']
type Translation = z.infer<typeof translation>
type Patch = z.infer<typeof patchBody>
type Query = z.infer<typeof listQuery>
const include = { translations: { select: { locale: true, title: true, slug: true, description: true, content: true } } } as const
type Row = { id: string; status: string; translations: Translation[] }
type View = { include: typeof include }
type Where = { id?: string; status?: string; translations?: { some: { slug: string } } }
interface ArticleTable {
  count(args: { where: Where }): Promise<number>
  findMany(args: View & { where: Where; skip: number; take: number; orderBy: ({ createdAt: 'desc' } | { id: 'asc' })[] }): Promise<Row[]>
  findFirst(args: View & { where: Where }): Promise<Row | null>
  create(args: View & { data: { image?: string | null; translations: { create: Translation[] } } }): Promise<Row>
  update(args: View & { where: { id: string; status?: string }; data: {
    image?: string | null; status?: string; publishedAt?: Date
    translations?: { upsert: { where: { articleId_locale: { articleId: string; locale: string } }; update: Translation; create: Translation }[] }
  } }): Promise<Row>
  delete(args: { where: { id: string } }): Promise<unknown>
}

@Injectable()
export class ArticleStore implements OnModuleDestroy {
  private postgres?: PostgresClient

  constructor(private readonly database: DatabaseService) {}

  private async run<T>(work: (table: ArticleTable) => Promise<T>): Promise<T> {
    try {
      if (process.env.ARTICLES_LEGACY_DATABASE_URL || process.env.ARTICLE_SOURCE === 'legacy-postgres') {
        const url = process.env.ARTICLES_LEGACY_DATABASE_URL || process.env.DATABASE_URL
        const config = url && !url.includes('${') ? { connectionString: url } : {
          host: process.env.DATABASE_HOST || 'localhost', port: Number(process.env.DATABASE_PORT || 5432),
          database: process.env.DATABASE_NAME || 'portfolio', user: process.env.DATABASE_USER || 'postgres',
          password: process.env.DATABASE_PASSWORD,
        }
        this.postgres ??= new PostgresClient({ adapter: new PrismaPg(config) })
        return await this.postgres.$transaction(tx => work(tx.article), { isolationLevel: 'RepeatableRead' })
      }
      return await this.database.getClient().$transaction(tx => work(tx.article), { isolationLevel: 'RepeatableRead' })
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      if (code === 'P2025') throw new NotFoundException()
      if (code === 'P2002' || code === 'P2034') throw new ConflictException()
      throw error
    }
  }

  list({ status, page, limit }: Query) {
    return this.run(async table => {
      const total = await table.count({ where: { status } })
      const data = await table.findMany({ where: { status }, include, skip: (page - 1) * limit, take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] })
      return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } }
    })
  }

  detail(key: string) {
    return this.run(async table => {
      const row = await table.findFirst({ where: { id: key }, include }) ??
        await table.findFirst({ where: { translations: { some: { slug: key } } }, include })
      if (!row) throw new NotFoundException()
      return row
    })
  }

  create(input: z.infer<typeof createBody>) {
    return this.run(table => table.create({ data: { image: input.image, translations: { create: input.translations } }, include }))
  }

  update(id: string, input: Patch) {
    const upsert = input.translations?.map(row => ({
      where: { articleId_locale: { articleId: id, locale: row.locale } }, update: row, create: row,
    }))
    return this.run(table => table.update({ where: { id }, include,
      data: { image: input.image, translations: upsert ? { upsert } : undefined } }))
  }

  private async apply(table: ArticleTable, id: string, action: Action) {
    if (action === 'delete') {
      await table.delete({ where: { id } })
      return
    }
    if (action === 'publish') {
      const row = await table.findFirst({ where: { id }, include })
      if (!row) throw new NotFoundException()
      if (row.status === 'PUBLISHED') throw new BadRequestException('Article déjà publié')
      return table.update({ where: { id, status: 'DRAFT' }, data: { status: 'PUBLISHED', publishedAt: new Date() }, include })
    }
    return table.update({ where: { id }, data: { status: 'DRAFT' }, include })
  }

  change(id: string, action: Action) {
    return this.run(table => this.apply(table, id, action))
  }

  batch({ ids, action }: z.infer<typeof batchBody>) {
    return this.run(async table => {
      for (const id of ids) await this.apply(table, id, action)
      return { success: true, count: ids.length, action }
    })
  }

  async onModuleDestroy() { await this.postgres?.$disconnect() }
}
