# ADR-0009: TanStack Query como camada de leitura

- **Status:** aceita (2026-12-24)

## Contexto

Estados de loading e erro precisam ser padronizados para dados locais e remotos.

## Decisão

Queries leem o repositório local ou a API; eventos do sync invalidam as queries afetadas.

## Consequências

Menos estado global manual; uma dependência a mais, amplamente conhecida.
