import { Injectable } from '@nestjs/common'
import { DatabaseService } from '../database.service.js'

@Injectable()
export class AuthAccounts {
  constructor(private readonly database: DatabaseService) {}

  findByEmail(email: string) {
    return this.database.getClient().user.findUnique({
      where: { email },
      select: { id: true, email: true, password: true },
    })
  }

  findById(id: string) {
    return this.database.getClient().user.findUnique({
      where: { id },
      select: { id: true, email: true },
    })
  }
}
