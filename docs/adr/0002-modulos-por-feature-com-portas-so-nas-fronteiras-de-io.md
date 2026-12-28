# ADR-0002: Módulos por feature com portas só nas fronteiras de I/O

- **Status:** aceita (2026-12-24). Substituída em parte pela [ADR-0013](0013-estrutura-enxuta-sessao-do-usuario-e-testes-em-tests.md): as pastas e as portas mudaram; a organização por feature continua.

## Contexto

Clean Architecture completa traria cerimônia desproporcional ao MVP; camadas horizontais espalhariam cada feature.

## Decisão

Organização por feature (`src/features/<feature>/`), com interfaces apenas onde há I/O ou troca prevista (a API de pedidos, o transporte da fila, a conectividade, a lib de UI). Fronteiras garantidas por lint. As pastas de cada feature estão na ADR-0013 (`model`, `data`, `hooks`, `components`, `screens`).

## Consequências

Regras puras (`model/`) testáveis sem React nem banco; troca de infraestrutura isolada num arquivo de `data/` ou de `lib/`. Cada nova interface precisa de motivo registrado.
