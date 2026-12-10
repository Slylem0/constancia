import { z } from 'zod'
import { amountMinor, currencies, majorAmount, methods } from '../../components/payment-values'

export const proposalSchema = z.object({
  amount_minor: z.number().int().positive(),
  currency: z.enum(currencies),
  date: z.iso.date().refine(date => date >= '0001-01-01'),
  method: z.enum(methods),
}).refine(({ amount_minor, currency }) =>
  amountMinor(String(majorAmount(amount_minor, currency)), currency) === amount_minor, { path: ['amount_minor'] })

export type ScreenshotProposal = z.infer<typeof proposalSchema>
