import { parse } from '../validation.js'
import { Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, Patch, Post, Query } from '@nestjs/common'
import { AuthService } from '../auth/auth.service.js'
import { ProjectStore, batchBody, createBody, listQuery, patchBody } from './project-store.js'

@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectStore, private readonly auth: AuthService) {}

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Query() query: unknown, @Headers('cookie') cookies?: string) {
    const filters = parse(listQuery, query)
    if (filters.status !== 'PUBLISHED') await this.auth.requireAdmin(cookies)
    return this.projects.list(filters)
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    const project = await this.projects.detail(id)
    if (project.status !== 'PUBLISHED') await this.auth.requireAdmin(cookies)
    return project
  }

  @Post()
  async create(@Body() body: unknown, @Headers('cookie') cookies?: string) {
    await this.auth.requireAdmin(cookies)
    return this.projects.create(parse(createBody, body))
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: unknown, @Headers('cookie') cookies?: string) {
    await this.auth.requireAdmin(cookies)
    return this.projects.update(id, parse(patchBody, body))
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    await this.auth.requireAdmin(cookies)
    await this.projects.change(id, 'delete')
  }

  @Post(':id/publish')
  @HttpCode(200)
  async publish(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    await this.auth.requireAdmin(cookies)
    return this.projects.change(id, 'publish')
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  async unpublish(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    await this.auth.requireAdmin(cookies)
    return this.projects.change(id, 'unpublish')
  }

  @Post('batch')
  @HttpCode(200)
  async batch(@Body() body: unknown, @Headers('cookie') cookies?: string) {
    await this.auth.requireAdmin(cookies)
    return this.projects.batch(parse(batchBody, body))
  }
}

@Controller('technologies')
export class TechnologiesController {
  constructor(private readonly projects: ProjectStore) {}

  @Get()
  list() { return this.projects.technologies() }
}
