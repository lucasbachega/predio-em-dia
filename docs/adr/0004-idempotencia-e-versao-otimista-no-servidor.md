# ADR-0004: Idempotência e versão otimista no servidor

- **Status:** aceita (2026-12-24)

## Contexto

Uma resposta perdida faria o app reenviar uma op já aplicada; um update reenviado viraria falso conflito.

## Decisão

Cada op tem `op_id` estável; `apply_ticket_op` grava o resultado em `sync_processed_ops` na mesma transação e devolve `duplicate` em reenvios. `update` e `delete` só aplicam se `version = baseVersion`.

## Consequências

Reenvio sempre seguro; conflitos detectáveis e resolvidos no app por uma política determinística.
