import { BadRequestException, Body, Controller, Delete, Get, Header, Headers, HttpCode, Param, Patch, Post, Query, UnauthorizedException } from '@nestjs/common'
import { z } from 'zod'
import { AuthService } from '../auth/auth.service.js'
import { ArticleStore, batchBody, createBody, listQuery, patchBody } from './article-store.js'

function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value)
  if (!result.success) throw new BadRequestException(result.error.issues)
  return result.data
}

@Controller('articles')
export class ArticlesController {
  constructor(private readonly articles: ArticleStore, private readonly auth: AuthService) {}

  private async admin(cookies?: string) {
    const token = cookies?.split(';').map(part => part.trim()).find(part => part.startsWith('auth_token='))?.slice(11)
    if (!token || !await this.auth.getSession(token)) throw new UnauthorizedException()
  }

  @Get()
  @Header('Cache-Control', 'private, no-store')
  async list(@Query() query: unknown, @Headers('cookie') cookies?: string) {
    const filters = parse(listQuery, query)
    if (filters.status === 'DRAFT') await this.admin(cookies)
    return this.articles.list(filters)
  }

  @Get(':id')
  @Header('Cache-Control', 'private, no-store')
  async detail(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    const article = await this.articles.detail(id)
    if (article.status !== 'PUBLISHED') await this.admin(cookies)
    return article
  }

  @Post()
  async create(@Body() body: unknown, @Headers('cookie') cookies?: string) {
    await this.admin(cookies)
    return this.articles.create(parse(createBody, body))
  }

  @Patch(':id')
  async update(@Param('id') id: string, @Body() body: unknown, @Headers('cookie') cookies?: string) {
    await this.admin(cookies)
    return this.articles.update(parse(z.uuid(), id), parse(patchBody, body))
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    await this.admin(cookies)
    await this.articles.change(parse(z.uuid(), id), 'delete')
  }

  @Post(':id/publish')
  @HttpCode(200)
  async publish(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    await this.admin(cookies)
    return this.articles.change(parse(z.uuid(), id), 'publish')
  }

  @Post(':id/unpublish')
  @HttpCode(200)
  async unpublish(@Param('id') id: string, @Headers('cookie') cookies?: string) {
    await this.admin(cookies)
    return this.articles.change(parse(z.uuid(), id), 'unpublish')
  }

  @Post('batch')
  @HttpCode(200)
  async batch(@Body() body: unknown, @Headers('cookie') cookies?: string) {
    await this.admin(cookies)
    return this.articles.batch(parse(batchBody, body))
  }
}
