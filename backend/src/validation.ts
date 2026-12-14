import { BadRequestException } from '@nestjs/common'
import type { z } from 'zod'

export function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value)
  if (!result.success) throw new BadRequestException(result.error.issues)
  return result.data
}
