import { z } from 'zod';

const RuntimeConfigSchema = z.object({
  supabaseUrl: z.url({ error: 'EXPO_PUBLIC_SUPABASE_URL ausente ou inválida' }),
  supabasePublishableKey: z
    .string({ error: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ausente' })
    .min(20, { error: 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY inválida' }),
});

export type RuntimeConfig = z.infer<typeof RuntimeConfigSchema>;

// O Expo só embute variáveis EXPO_PUBLIC_* lidas por nome; por isso o objeto é montado campo a campo.
export function readRuntimeConfig(): RuntimeConfig {
  const parsed = RuntimeConfigSchema.safeParse({
    supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
    supabasePublishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => issue.message).join('; ');
    throw new Error(`Configuração inválida: ${problems}. Veja .env.example.`);
  }
  return parsed.data;
}
