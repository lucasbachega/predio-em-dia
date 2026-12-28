# ADR-0009: TanStack Query para leitura e escrita

- **Status:** aceita (2026-12-24). Substituída em parte pela [ADR-0013](0013-estrutura-enxuta-sessao-do-usuario-e-testes-em-tests.md): as escritas também passam pelo TanStack e os serviços vêm de `useUserSession()`.

## Contexto

Estados de loading e erro precisam ser padronizados para dados locais e remotos.

## Decisão

Leituras por `useQuery` (SQLite local ou API) e escritas por `useMutation`. Cada escrita local põe o resultado no cache na hora; quando o banco local muda (escrita, envio ou pull), o `ChangeBus` invalida as consultas de chamados e a tela relê do SQLite. Os hooks pegam os serviços do usuário logado com `useUserSession()`.

## Consequências

Menos estado global manual; uma dependência a mais, amplamente conhecida.
