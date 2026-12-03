import { Injectable, ServiceUnavailableException } from '@nestjs/common'
import type { OnModuleDestroy } from '@nestjs/common'
import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from './generated/prisma/client.js'

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private client?: PrismaClient

  getClient() {
    const url = process.env.DATABASE_URL

    if (!url?.startsWith('mysql://')) {
      throw new ServiceUnavailableException('Database unavailable')
    }

    this.client ??= new PrismaClient({ adapter: new PrismaMariaDb(url) })
    return this.client
  }

  async onModuleDestroy() {
    await this.client?.$disconnect()
  }
}
