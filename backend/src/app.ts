import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AuthAccounts } from './auth/auth-accounts.js'
import { AuthController } from './auth/auth.controller.js'
import { AuthService } from './auth/auth.service.js'
import { DatabaseService } from './database.service.js'
import { HealthController } from './health.controller.js'

@Module({
  controllers: [AuthController, HealthController],
  providers: [AuthAccounts, AuthService, DatabaseService],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')
  return app
}
