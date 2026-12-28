# ADR-0012: Pastas em features, shared e setup

- **Status:** aceita (2026-12-28). Substitui a organização de pastas da ADR-0002; as regras de dependência continuam as mesmas.

## Contexto

`src` tinha sete pastas no topo (`app`, `bootstrap`, `core`, `features`, `infra`, `sync`, `ui`) e cada feature usava nomes de camada (`domain`, `application`, `infrastructure`, `presentation`). Na prática ficava difícil saber onde criar um arquivo novo, e `presentation` misturava telas, componentes, hooks e textos.

## Decisão

Três áreas no topo de `src`, além das rotas:

- `features/<nome>/` com `screens/`, `components/`, `hooks/`, `model/`, `services/`, `data/`, `labels.ts`, `messages.ts` e `index.ts`.
- `shared/` com o que serve a mais de uma feature: `ui`, `offline`, `db`, `api`, `connectivity`, `lib`.
- `setup/` com a montagem do app: providers, navegação raiz e criação dos serviços.

Cada tela e cada componente tem uma pasta própria com o arquivo, o teste e um `index.ts`. O resto (`model`, `services`, `data`, `hooks`) fica em arquivos soltos com o teste ao lado.

Os nomes trocam, as camadas não: `model` é o antigo `domain` (puro), `services` é `application` (casos de uso e portas), `data` é `infrastructure` (adapters).

## Consequências

- Uma pergunta por arquivo novo: é de uma feature ou é compartilhado? É tela, componente, hook, regra, serviço ou acesso a dados?
- O ESLint segue barrando: feature importando outra feature, `shared` importando features, `model` importando React, Supabase ou SQLite, e o Paper fora de `shared/ui`.
- Testes importam utilitários por `@tests/*` em vez de caminhos relativos longos.
