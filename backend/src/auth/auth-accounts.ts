import { Injectable, Logger } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { Pool } from 'pg'
import { DatabaseService } from '../database.service.js'

type Identity = { id: string; email: string }
type Account = Identity & { password: string }

@Injectable()
export class AuthAccounts implements OnModuleDestroy {
  private readonly logger = new Logger(AuthAccounts.name)
  private legacyPool?: Pool

  constructor(private readonly database: DatabaseService) {}

  private getLegacyPool() {
    const { AUTH_LEGACY_DATABASE_URL, AUTH_ACCOUNT_SOURCE, DATABASE_URL } = process.env
    if (!AUTH_LEGACY_DATABASE_URL && AUTH_ACCOUNT_SOURCE !== 'legacy-postgres') return

    if (!this.legacyPool) {
      const connectionString = AUTH_LEGACY_DATABASE_URL ||
        (DATABASE_URL && !DATABASE_URL.includes('${') ? DATABASE_URL : undefined)
      const config = connectionString ? { connectionString } : {
        host: process.env.DATABASE_HOST || 'localhost',
        port: Number(process.env.DATABASE_PORT || '5432'),
        user: process.env.DATABASE_USER || 'postgres',
        password: process.env.DATABASE_PASSWORD,
        database: process.env.DATABASE_NAME || 'portfolio',
      }
      this.legacyPool = new Pool({ ...config, max: 3, connectionTimeoutMillis: 3_000 })
      this.legacyPool.on('error', () => this.logger.warn('Legacy account connection lost'))
    }
    return this.legacyPool
  }

  async findByEmail(email: string): Promise<Account | null> {
    const legacy = this.getLegacyPool()
    if (legacy) {
      const { rows } = await legacy.query<Account>(
        'SELECT id, email, password FROM public.users WHERE email = $1',
        [email],
      )
      return rows[0] ?? null
    }

    return this.database.getClient().user.findUnique({
      where: { email },
      select: { id: true, email: true, password: true },
    })
  }

  async findById(id: string): Promise<Identity | null> {
    const legacy = this.getLegacyPool()
    if (legacy) {
      const { rows } = await legacy.query<Identity>('SELECT id, email FROM public.users WHERE id = $1', [id])
      return rows[0] ?? null
    }

    return this.database.getClient().user.findUnique({
      where: { id },
      select: { id: true, email: true },
    })
  }

  async onModuleDestroy() {
    await this.legacyPool?.end()
  }
}
