import { BadRequestException, Controller, HttpCode, Injectable, Post, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common'
import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fileTypeFromBuffer } from 'file-type'
import { AuthService } from './auth/auth.service.js'

export function mediaDirectory() {
  return resolve(process.env.UPLOAD_DIR || fileURLToPath(new URL('../../public/uploads', import.meta.url)))
}

@Injectable()
export class MediaAdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService) {}

  async canActivate(context: ExecutionContext) {
    const { headers } = context.switchToHttp().getRequest<IncomingMessage>()
    const bearer = headers.authorization?.match(/^Bearer ([^\s;]+)$/i)?.[1]
    await this.auth.requireAdmin([headers.cookie, bearer && `auth_token=${bearer}`].filter(Boolean).join('; '))
    return true
  }
}

const formats = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
@Controller('upload')
export class MediaController {
  @Post()
  @HttpCode(200)
  @UseGuards(MediaAdminGuard)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 } }))
  async upload(@UploadedFile() file?: { buffer: Buffer; mimetype: string }) {
    if (!file || !formats.has(file.mimetype)) throw new BadRequestException('Image manquante ou format non accepté')
    const type = await fileTypeFromBuffer(file.buffer).catch(() => undefined)
    if (!type || type.mime !== file.mimetype) throw new BadRequestException('Format d’image invalide')
    const directory = mediaDirectory()
    const filename = `${randomUUID()}.${type.ext}`
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, filename), file.buffer, { flag: 'wx' })
    return { url: `/uploads/${filename}`, filename, size: file.buffer.length, mimeType: type.mime }
  }
}
