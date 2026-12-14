import { ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import type { Prisma } from './generated/prisma/client.js'
import { DatabaseService } from './database.service.js'

@Injectable()
export class ContentDatabase {
  constructor(private readonly database: DatabaseService) {}

  async run<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.database.getClient().$transaction(work, { isolationLevel: 'RepeatableRead' })
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      if (code === 'P2025') throw new NotFoundException()
      if (code === 'P2002' || code === 'P2034') throw new ConflictException()
      throw error
    }
  }
}
