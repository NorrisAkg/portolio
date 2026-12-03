import 'reflect-metadata'
import { ContentDatabase } from './content-database.js'
import { ProjectStore } from './projects/project-store.js'
import { ProjectsController, TechnologiesController } from './projects/projects.controller.js'
import { ArticleStore } from './articles/article-store.js'
import { ArticlesController } from './articles/articles.controller.js'
import { Module } from '@nestjs/common'
import { NestFactory } from '@nestjs/core'
import { AuthAccounts } from './auth/auth-accounts.js'
import { AuthController } from './auth/auth.controller.js'
import { AuthService } from './auth/auth.service.js'
import { DatabaseService } from './database.service.js'
import { HealthController } from './health.controller.js'

@Module({
  controllers: [ProjectsController, TechnologiesController, ArticlesController, AuthController, HealthController],
  providers: [ContentDatabase, ProjectStore, ArticleStore, AuthAccounts, AuthService, DatabaseService],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create(AppModule)
  app.setGlobalPrefix('api')
  return app
}
