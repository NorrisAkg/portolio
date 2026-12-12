import { Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { AuthAccounts } from './auth-accounts.js'

export const SESSION_SECONDS = 7 * 24 * 60 * 60
const dummyHash = bcrypt.hashSync('synthetic account', 10)

function signingSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret?.trim()) throw new ServiceUnavailableException('Authentification indisponible')
  return secret
}

@Injectable()
export class AuthService {
  constructor(private readonly accounts: AuthAccounts) {}

  async requireAdmin(cookies?: string) {
    const token = cookies?.split(';').map(part => part.trim()).find(part => part.startsWith('auth_token='))?.slice(11)
    if (!token || !await this.getSession(token)) throw new UnauthorizedException()
  }

  async login(email: string, password: string) {
    const secret = signingSecret()
    const account = await this.accounts.findByEmail(email)
    const matches = await bcrypt.compare(password, account?.password ?? dummyHash)
    if (!account || !matches) throw new UnauthorizedException('Identifiants invalides')

    const user = { id: account.id, email: account.email }
    const token = jwt.sign(user, secret, { algorithm: 'HS256', expiresIn: SESSION_SECONDS })
    return { user, token }
  }

  async getSession(token: string) {
    const secret = signingSecret()
    let claims
    try {
      claims = jwt.verify(token, secret, { algorithms: ['HS256'] })
    } catch {
      return null
    }

    if (typeof claims === 'string' || typeof claims.id !== 'string' || typeof claims.exp !== 'number') return null
    return this.accounts.findById(claims.id)
  }
}
