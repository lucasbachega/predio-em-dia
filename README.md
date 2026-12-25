# Prédio em Dia

Os consertos do prédio numa lista só, mesmo sem sinal. App para síndicos de prédios pequenos registrarem chamados de manutenção offline e chamarem um profissional por um catálogo simulado do Gisul.

> **Status:** Etapas 1 a 6 concluídas (fundação, design system, autenticação, chamados offline, sincronização e pedido simulado ao Gisul). O plano completo, as decisões e o andamento estão em [`prompt-plan.md`](prompt-plan.md).

## Requisitos

- Node 22.13+, 24.3+ ou 26+
- Docker (para o Supabase local)
- Deno 2 (para as Edge Functions): `brew install deno`
- Android Studio (emulador) ou Xcode (simulador), ou o app Expo Go no celular

## Como rodar

```bash
npm install
cp .env.example .env

npx supabase start          # sobe Postgres, Auth e API locais (Docker)
npx supabase db reset       # aplica migrações e seed
npx supabase status         # copie a URL da API e a publishable key para o .env
npm run db:users            # cria sindica@predio.dev e sindico2@predio.dev (senha: predio-dev-123, só local)

npm start                   # Expo; pressione "a" (Android) ou "i" (iOS)
```

## Scripts

| Comando                   | O que faz                                                                    |
| ------------------------- | ---------------------------------------------------------------------------- |
| `npm run check`           | typecheck + lint + testes do app                                             |
| `npm run typecheck`       | TypeScript em modo estrito                                                   |
| `npm run lint`            | ESLint (`typescript-eslint` strict-type-checked + fronteiras de arquitetura) |
| `npm test`                | Testes do app (Jest)                                                         |
| `npm run functions:check` | `deno check`, `deno lint` e `deno test` da Edge Function                     |
| `npm run db:test`         | Testes do banco com pgTAP (`supabase test db`)                               |
| `npm run db:types`        | Regenera `src/infra/supabase/database.types.ts` a partir do banco local      |

## Estrutura

```text
src/
  app/          rotas (Expo Router)
  core/         erros, Result, tipos com marca, configuração
  features/     módulos por feature: domain, application, infrastructure, presentation
  infra/        adapters de infraestrutura (SQLite, Supabase, rede)
  sync/         fila offline: coalescência, envio em lotes, retry, conflitos e pull
  ui/           design system: tokens, tema e componentes (única pasta que usa o Paper)
supabase/
  migrations/   schema, RLS e funções transacionais
  functions/    Edge Function sync-push e contratos zod compartilhados com o app
  tests/        testes pgTAP
docs/adr/       decisões de arquitetura
```

## Decisões principais

Resumo em [`docs/adr`](docs/adr/README.md). Os cinco itens pedidos pelo desafio (problema e público, decisões e o que ficou de fora, modelo de dados, segurança e métricas) entram nesta página na Etapa 8.
