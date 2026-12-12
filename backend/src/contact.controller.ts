import { Body, Controller, HttpCode, Post, ServiceUnavailableException } from '@nestjs/common'
import nodemailer from 'nodemailer'
import { z } from 'zod'
import { parse } from './validation.js'

const contact = z.object({
  name: z.string().trim().min(1).max(160).regex(/^[^\r\n]+$/),
  email: z.email().max(254),
  message: z.string().trim().min(1).max(16000),
})

@Controller('contact')
export class ContactController {
  @Post()
  @HttpCode(200)
  async send(@Body() body: unknown) {
    const { name, email, message } = parse(contact, body)
    const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASS: pass } = process.env
    if (!host || !user || !pass) return { success: true, sent: false, note: 'SMTP non configuré' }

    const port = Number(process.env.SMTP_PORT || 587)
    const transport = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } })
    try {
      await transport.sendMail({
        from: process.env.SMTP_FROM || '"Norris Portfolio" <noreply@portfolio.local>',
        to: process.env.CONTACT_EMAIL || process.env.SMTP_TO || 'hello@norrisakogbede.com',
        replyTo: email,
        subject: `[Contact Portfolio] Message de ${name}`,
        text: `Nom: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
      })
    } catch {
      throw new ServiceUnavailableException('Envoi du message indisponible')
    }
    return { success: true, sent: true }
  }
}
