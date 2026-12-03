import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { PrismaClient as PostgresClient, type Prisma as Pg } from '@prisma/client'
import type { Prisma as Mysql } from './generated/prisma/client.js'
import { PrismaPg } from '@prisma/adapter-pg'
import { DatabaseService } from './database.service.js'

@Injectable()
export class ContentDatabase implements OnModuleDestroy {
  private readonly clients = new Map<string, PostgresClient>()

  constructor(private readonly database: DatabaseService) {}

  async run<T>(domain: 'articles' | 'projects', work: (tx: Pg.TransactionClient | Mysql.TransactionClient) => Promise<T>): Promise<T> {
    try {
      const legacyUrl = domain === 'articles' ? process.env.ARTICLES_LEGACY_DATABASE_URL : process.env.PROJECTS_LEGACY_DATABASE_URL
      const source = domain === 'articles' ? process.env.ARTICLE_SOURCE : process.env.PROJECT_SOURCE
      if (legacyUrl || source === 'legacy-postgres') {
        const url = legacyUrl || process.env.DATABASE_URL
        const config = url && !url.includes('${') ? { connectionString: url } : {
          host: process.env.DATABASE_HOST || 'localhost', port: Number(process.env.DATABASE_PORT || 5432),
          database: process.env.DATABASE_NAME || 'portfolio', user: process.env.DATABASE_USER || 'postgres',
          password: process.env.DATABASE_PASSWORD,
        }
        const postgres = this.clients.get(domain) ?? new PostgresClient({ adapter: new PrismaPg(config) })
        this.clients.set(domain, postgres)
        return await postgres.$transaction(work, { isolationLevel: 'RepeatableRead' })
      }
      return await this.database.getClient().$transaction(work, { isolationLevel: 'RepeatableRead' })
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      if (code === 'P2025') throw new NotFoundException()
      if (code === 'P2002' || code === 'P2034') throw new ConflictException()
      throw error
    }
  }

  async onModuleDestroy() {
    await Promise.all([...this.clients.values()].map(client => client.$disconnect()))
  }
}
