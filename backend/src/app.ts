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

import type { NestExpressApplication } from '@nestjs/platform-express'
import { ContactController } from './contact.controller.js'
import { MediaAdminGuard, MediaController, mediaDirectory } from './media.controller.js'

@Module({
  controllers: [ContactController, MediaController, ProjectsController, TechnologiesController, ArticlesController, AuthController, HealthController],
  providers: [MediaAdminGuard, ContentDatabase, ProjectStore, ArticleStore, AuthAccounts, AuthService, DatabaseService],
})
class AppModule {}

export async function createApp() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  app.useStaticAssets(mediaDirectory(), {
    prefix: '/uploads/', index: false, redirect: false,
    setHeaders(response) {
      response.setHeader('X-Content-Type-Options', 'nosniff')
      response.setHeader('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'")
    },
  })
  app.setGlobalPrefix('api')
  return app
}
