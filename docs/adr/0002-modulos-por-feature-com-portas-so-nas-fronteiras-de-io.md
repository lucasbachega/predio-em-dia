# ADR-0002: Módulos por feature com portas só nas fronteiras de I/O

- **Status:** aceita (2026-12-24). Nomes das pastas atualizados pela [ADR-0012](0012-pastas-app-components-features-modules-setup.md).

## Contexto

Clean Architecture completa traria cerimônia desproporcional ao MVP; camadas horizontais espalhariam cada feature.

## Decisão

Organização por feature (`src/features/<feature>/{domain,application,infrastructure,presentation}`), com portas apenas onde há I/O ou troca prevista (armazenamento, rede, conectividade, UI lib). Fronteiras garantidas por lint.

## Consequências

Domínio puro e testável; troca de infraestrutura isolada em adapters. Cada nova porta precisa de motivo registrado.
