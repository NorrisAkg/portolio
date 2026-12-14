import { Controller, Get, ServiceUnavailableException } from '@nestjs/common'
import { DatabaseService } from './database.service.js'

@Controller('health')
export class HealthController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  liveness() {
    return { status: 'ok' }
  }

  @Get('ready')
  async readiness() {
    try {
      await this.database.getClient().$queryRaw`SELECT 1`
      return { status: 'ok' }
    } catch {
      throw new ServiceUnavailableException('Database unavailable')
    }
  }
}
