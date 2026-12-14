import { BadRequestException, Body, Controller, Get, Header, Headers, HttpCode, Post, Res } from '@nestjs/common'
import type { ServerResponse } from 'node:http'
import { z } from 'zod'
import { AuthService, SESSION_SECONDS } from './auth.service.js'

const COOKIE_NAME = 'auth_token'
const loginBody = z.object({ email: z.email(), password: z.string().min(1) })

function setSessionCookie(response: ServerResponse, token = '', maxAge = 0) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : ''
  response.setHeader('Set-Cookie', `${COOKIE_NAME}=${token}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`)
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: ServerResponse) {
    const input = loginBody.safeParse(body)
    if (!input.success) throw new BadRequestException('Email ou mot de passe invalide')

    const { user, token } = await this.auth.login(input.data.email, input.data.password)
    setSessionCookie(response, token, SESSION_SECONDS)
    return { user }
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  @Header('Content-Type', 'application/json')
  async me(@Headers('cookie') cookies: string | undefined, @Res({ passthrough: true }) response: ServerResponse) {
    const prefix = `${COOKIE_NAME}=`
    const token = cookies?.split(';').map(cookie => cookie.trim())
      .find(cookie => cookie.startsWith(prefix))?.slice(prefix.length)
    if (!token) return 'null'

    const user = await this.auth.getSession(token)
    if (user) return user

    setSessionCookie(response)
    return 'null'
  }

  @Post('logout')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  logout(@Res({ passthrough: true }) response: ServerResponse) {
    setSessionCookie(response)
    return { success: true }
  }
}
