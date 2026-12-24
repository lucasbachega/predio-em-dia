# ADR-0011: Trunk-based, Conventional Commits, SemVer e três ambientes

- **Status:** aceita (2026-12-24)

## Contexto

Precisamos de um fluxo simples para uma pessoa que escale para um time.

## Decisão

`main` protegida com branches curtas; Conventional Commits; versão em `package.json` com `runtimeVersion` por versão do app; ambientes development, preview (homologação) e production via `APP_ENV` e perfis do EAS.

## Consequências

CI real em todo PR; deploy de homologação e release escritos e desligados até existirem as contas.
