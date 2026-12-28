# ADR-0012: Pastas em app, components, features, modules e setup

- **Status:** substituída em parte pela [ADR-0013](0013-estrutura-enxuta-sessao-do-usuario-e-testes-em-tests.md) (2026-12-28): `modules/` virou `lib/`, as features têm menos pastas e não há mais uma pasta por componente.

## Contexto

`src` tinha sete pastas no topo (`app`, `bootstrap`, `core`, `features`, `infra`, `sync`, `ui`) e cada feature usava nomes de camada (`domain`, `application`, `infrastructure`, `presentation`). Era difícil saber onde criar um arquivo novo, e `presentation` misturava telas, componentes, hooks e textos.

## Decisão

Seis pastas no topo de `src`, no formato comum em projetos de front-end:

- `app/`: rotas do Expo Router.
- `components/`: o design system (`primitives`, `patterns`, `feedback`, `theme`).
- `features/<nome>/`: `screens/`, `components/`, `hooks/`, `model/`, `services/`, `data/`, `labels.ts`, `messages.ts` e `index.ts`.
- `modules/`: infraestrutura sem tela (`offline`, `database`, `api`, `connectivity`, `core`).
- `utils/`: funções puras (datas, dinheiro, `Result`, iniciais, timeout), sem dependência de nada do app.
- `setup/`: providers, navegação raiz e criação dos serviços.

Todo componente, tela ou provider tem uma pasta com o mesmo nome contendo o arquivo, o teste e um `index.ts`. Arquivos sem tela ficam soltos com o teste ao lado.

Os nomes trocam, as camadas não: `model` é o antigo `domain` (puro), `services` é `application` (casos de uso e portas), `data` é `infrastructure` (adapters).

## Consequências

- Uma pergunta por arquivo novo: é de uma feature, é visual e genérico (`components`) ou é infraestrutura (`modules`)?
- O ESLint segue barrando: feature importando outra feature, `components` ou `modules` importando features, `model` importando React, Supabase, SQLite ou componentes, e o Paper fora de `components`.
- Testes importam utilitários por `@tests/*` em vez de caminhos relativos longos.
