# ADR-0006: Regras transacionais em funções SQL; escrita direta bloqueada

- **Status:** aceita (2026-12-24)

## Contexto

Idempotência, versão e escrita precisam acontecer numa única transação, e o app não deve escrever direto nas tabelas.

## Decisão

`apply_ticket_op` e `request_service` com `security definer`, `search_path` vazio e checagem explícita de `auth.uid()`; tabelas sem permissão de escrita para `anon` e `authenticated`.

## Consequências

Regras valem mesmo se o app tiver bug; exige pgTAP cobrindo acesso cruzado.
