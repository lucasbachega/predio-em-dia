# ADR-0005: Uma Edge Function em TypeScript para as escritas da fila

- **Status:** aceita (2026-12-24)

## Contexto

O backend deve ser tipado, mas cada camada extra tem custo de latência e manutenção.

## Decisão

`sync-push` (Deno) valida o lote com zod, processa em ordem e converte o resultado para o contrato. O pedido ao Gisul chama `request_service` direto via RPC; leituras vão ao PostgREST com RLS.

## Consequências

Backend em TS onde há lógica de borda. O pedido ganha Edge Function própria quando houver integração real.
