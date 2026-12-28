import { z } from 'zod';

import { PREFERRED_PERIODS } from './order';

export const orderFormSchema = z.object({
  preferredDate: z.iso.date({ error: 'Escolha uma data' }),
  preferredPeriod: z.enum(PREFERRED_PERIODS, { error: 'Escolha um turno' }),
  notes: z
    .string()
    .trim()
    .max(300, { error: 'Use no máximo 300 caracteres' })
    .transform((value) => (value === '' ? null : value)),
});

export type OrderFormInput = z.input<typeof orderFormSchema>;
export type OrderFormValues = z.output<typeof orderFormSchema>;
