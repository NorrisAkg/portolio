import { Injectable, NotFoundException } from '@nestjs/common'
import { z } from 'zod'
import { ContentDatabase } from '../content-database.js'

const translation = z.object({
  locale: z.string().min(2).max(5), title: z.string().min(1), slug: z.string().min(1),
  description: z.string(), content: z.string(), outcome: z.string(), durationLabel: z.string(),
})
const link = z.union([z.url({ protocol: /^https?$/ }), z.literal('')]).nullable().optional()
export const createBody = z.object({
  year: z.string().min(1), dur: z.string().min(1), tone: z.enum(['warm', 'cool', 'navy']).optional(),
  image: z.string().nullable().optional(), githubUrl: link, liveUrl: link, featured: z.boolean().optional(),
  translations: z.array(translation).min(1), technologyIds: z.array(z.string()).optional(),
})
export const patchBody = createBody.partial().extend({ translations: z.array(translation).optional() })
export const batchBody = z.object({ ids: z.array(z.string().min(1)).min(1), action: z.enum(['publish', 'unpublish', 'delete']) })
export const listQuery = z.object({
  featured: z.enum(['true', 'false']).transform(value => value === 'true').optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'ALL']).default('PUBLISHED'),
})

const include = {
  technologies: { select: { id: true, name: true, slug: true, icon: true } },
  translations: { select: { locale: true, title: true, slug: true, description: true, content: true, outcome: true, durationLabel: true } },
} as const
type Translation = z.infer<typeof translation>
type Fields = Omit<z.infer<typeof createBody>, 'translations' | 'technologyIds'>
type View = { include: typeof include }
type Row = { id: string; status: string }
type Id = { id: string }
type Action = z.infer<typeof batchBody>['action']
interface Projects {
  findMany(args: View & { where: { status?: string; featured?: boolean }; orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] }): Promise<Row[]>
  findFirst(args: View & { where: Id | { translations: { some: { slug: string } } } }): Promise<Row | null>
  create(args: View & { data: Fields & { translations: { create: Translation[] }; technologies?: { connect: Id[] } } }): Promise<Row>
  update(args: View & { where: Id; data: Partial<Fields> & {
    status?: string; publishedAt?: Date; technologies?: { set: Id[] }
    translations?: { upsert: { where: { projectId_locale: { projectId: string; locale: string } }; create: Translation; update: Translation }[] }
  } }): Promise<Row>
  delete(args: { where: Id }): Promise<unknown>
}

@Injectable()
export class ProjectStore {
  constructor(private readonly database: ContentDatabase) {}

  private run<T>(work: (projects: Projects) => Promise<T>) {
    return this.database.run('projects', tx => work(tx.project))
  }

  technologies() {
    return this.database.run('projects', tx => {
      const technologies: { findMany(args: { orderBy: { name: 'asc' } }): Promise<{ id: string; name: string }[]> } = tx.technology
      return technologies.findMany({ orderBy: { name: 'asc' } })
    })
  }

  list({ status, featured }: z.infer<typeof listQuery>) {
    return this.run(projects => projects.findMany({ include, where: { status: status === 'ALL' ? undefined : status, featured },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }] }))
  }

  detail(key: string) {
    return this.run(async projects => {
      const row = await projects.findFirst({ include, where: { id: key } }) ??
        await projects.findFirst({ include, where: { translations: { some: { slug: key } } } })
      if (!row) throw new NotFoundException()
      return row
    })
  }

  create({ translations, technologyIds, githubUrl, liveUrl, ...fields }: z.infer<typeof createBody>) {
    return this.run(projects => projects.create({ include, data: { ...fields, githubUrl: githubUrl || null,
      liveUrl: liveUrl || null, translations: { create: translations },
      technologies: { connect: (technologyIds ?? []).map(id => ({ id })) } } }))
  }

  update(id: string, { translations, technologyIds, githubUrl, liveUrl, ...fields }: z.infer<typeof patchBody>) {
    return this.run(projects => projects.update({ include, where: { id }, data: { ...fields,
      githubUrl: githubUrl === '' ? null : githubUrl, liveUrl: liveUrl === '' ? null : liveUrl,
      technologies: technologyIds && { set: technologyIds.map(id => ({ id })) },
      translations: translations && { upsert: translations.map(row => ({
        where: { projectId_locale: { projectId: id, locale: row.locale } }, create: row, update: row,
      })) },
    } }))
  }

  private async apply(projects: Projects, id: string, action: Action) {
    if (action === 'delete') {
      await projects.delete({ where: { id } })
      return
    }
    const data = action === 'publish' ? { status: 'PUBLISHED', publishedAt: new Date() } : { status: 'DRAFT' }
    return projects.update({ where: { id }, include, data })
  }

  change(id: string, action: Action) {
    return this.run(projects => this.apply(projects, id, action))
  }

  batch({ ids, action }: z.infer<typeof batchBody>) {
    return this.run(async projects => {
      for (const id of ids) await this.apply(projects, id, action)
      return { success: true, action, count: ids.length }
    })
  }
}
