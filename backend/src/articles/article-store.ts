import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ContentDatabase } from '../content-database.js'
import { z } from 'zod'

const translation = z.object({
  locale: z.string().min(2).max(5), title: z.string().min(1), slug: z.string().min(1),
  description: z.string(), content: z.string(),
})
const translations = z.array(translation).min(1).refine(rows => new Set(rows.map(row => row.locale)).size === rows.length)
const coverImage = z.union([z.url({ protocol: /^https?$/ }), z.string().regex(/^\/uploads\/[\w.-]+\.(?:png|jpe?g|webp|gif|svg)$/i)])
export const createBody = z.object({ image: coverImage.nullable().optional(), translations })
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
export class ArticleStore {
  constructor(private readonly database: ContentDatabase) {}

  private run<T>(work: (table: ArticleTable) => Promise<T>) {
    return this.database.run('articles', tx => work(tx.article))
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

}
