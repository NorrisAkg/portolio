import 'reflect-metadata'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { DatabaseService } from './database.service.js'
import { HealthController } from './health.controller.js'

@Module({
  controllers: [HealthController],
  providers: [DatabaseService],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')
  return app
}
