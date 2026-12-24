# ADR-0007: Contratos zod compartilhados entre app e Edge Functions

- **Status:** aceita (2026-12-24)

## Contexto

Tipos duplicados entre app e backend divergem com o tempo.

## Decisão

Contratos em `supabase/functions/_shared/contracts`, importados pelo app via alias `@contracts/*` e pela function via import map. Só podem importar `zod`.

## Consequências

Validado na Etapa 1: Metro empacota e Deno checa o mesmo arquivo.
