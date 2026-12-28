import { z } from 'zod';

import { parseMoneyToCents } from '@/modules/core/money';

import { TICKET_CATEGORIES, TICKET_URGENCIES } from './ticket';

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, { error: `Use até ${max} caracteres` })
    .transform((value) => (value === '' ? null : value));

export const ticketFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, { error: 'Use pelo menos 3 caracteres' })
    .max(80, { error: 'Use até 80 caracteres' }),
  description: optionalText(500),
  location: z
    .string()
    .trim()
    .min(1, { error: 'Informe o local' })
    .max(60, { error: 'Use até 60 caracteres' }),
  category: z.enum(TICKET_CATEGORIES, { error: 'Escolha uma categoria' }),
  urgency: z.enum(TICKET_URGENCIES, { error: 'Escolha a urgência' }),
});

export type TicketFormInput = z.input<typeof ticketFormSchema>;
export type TicketFormValues = z.output<typeof ticketFormSchema>;

export const resolutionFormSchema = z
  .object({
    cost: z.string(),
    note: optionalText(300),
  })
  .transform(({ cost, note }, context) => {
    if (cost.trim() === '') return { costCents: null, note };
    const costCents = parseMoneyToCents(cost);
    if (costCents === null) {
      context.addIssue({
        code: 'custom',
        path: ['cost'],
        message: 'Use um valor como 150,00 (até R$ 999.999,99)',
      });
      return z.NEVER;
    }
    return { costCents, note };
  });

export type ResolutionInput = z.input<typeof resolutionFormSchema>;
export type ResolutionValues = z.output<typeof resolutionFormSchema>;
