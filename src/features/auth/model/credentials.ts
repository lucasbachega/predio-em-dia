import { z } from 'zod';

export const credentialsSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: 'Informe o e-mail' })
    .pipe(z.email({ error: 'E-mail inválido' })),
  password: z.string().min(1, { error: 'Informe a senha' }),
});

export type CredentialsInput = z.input<typeof credentialsSchema>;
export type Credentials = z.output<typeof credentialsSchema>;
