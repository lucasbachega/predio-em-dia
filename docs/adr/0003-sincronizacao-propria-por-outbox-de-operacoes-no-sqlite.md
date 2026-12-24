# ADR-0003: Sincronização própria por outbox de operações no SQLite

- **Status:** aceita (2026-12-24)

## Contexto

O app precisa funcionar offline com consistência, sem depender de lib de sync.

## Decisão

Fila persistente (`outbox`) gravada na mesma transação da alteração local, processada em lotes, com agrupamento de operações, retry com backoff e jitter, e bloqueio por entidade.

## Consequências

Controle total sobre idempotência, conflito e ordem; mais código próprio, coberto pelos invariantes I1–I7 em testes.
