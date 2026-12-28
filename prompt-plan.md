# Prédio em Dia — plano de execução

> Documento vivo. Toda decisão nova entra aqui antes de virar código.
> Status: **Etapas 1 a 7 concluídas.** Próximas: Etapa 8 (E2E e endurecimento) e Etapa 9 (entrega).

> Depois da Etapa 7 as pastas foram renomeadas ([ADR-0012](docs/adr/0012-pastas-app-components-features-modules-setup.md)): `domain` → `model`, `application` → `services`, `infrastructure` → `data`, `presentation` → `screens`/`components`/`hooks`, `src/ui` → `src/components`, `src/sync` → `src/modules/offline`, `src/infra` → `src/modules/database` e `src/modules/api`, `src/core` → `src/modules/core`, `src/bootstrap` → `src/setup`. Os caminhos abaixo são os da época em que o plano foi escrito.

## 0. Contexto e ponto de partida

- **Produto:** app para síndico de prédio pequeno registrar chamados de manutenção, mesmo offline, e chamar um profissional por um catálogo simulado do Gisul (pedido com protocolo, sem pagamento).
- **Origem dos requisitos:** PDF do desafio técnico (6 requisitos + README com 5 itens) e o documento "Prédio em Dia — requisitos e plano de desenvolvimento" (RF01–RF18, RN01–RN14, RNF01–RNF10).
- **Projeto atual:** repositório criado na Etapa 1 a partir do template padrão do SDK 58. Rotas ficam em `src/app/` (convenção do template), não em `app/`.
- **Mudanças em relação ao documento de requisitos:** o sync deixa de ser "flag `is_dirty` + upsert" e passa a ser uma **fila de operações (outbox)** com idempotência e versionamento no servidor; as escritas da fila passam por uma **Edge Function em TypeScript**; a UI passa a usar **React Native Paper atrás de uma camada bridge**.

### Calibragem do escopo (versão 2)

O desafio estima 6–8h e avalia "foco no essencial". A versão 1 deste plano somava ~23h. A versão 2 mantém inteiro o que dá nota e corta o que é infraestrutura de time grande:

| Mantido inteiro                                                                  | Reduzido                                                                     | Fora (documentado como próximo passo)                |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------- |
| Fila com os 7 invariantes, agrupamento, retry, idempotência e versão no servidor | Conflito: 3 regras em vez de 4                                               | Sync em segundo plano                                |
| Uma Edge Function em TS (`sync-push`) com contratos zod compartilhados           | Pedido via RPC direto (tipado), sem Edge Function própria                    | Testes Jest contra o Supabase local (pgTAP cobre)    |
| Escrita só por funções SQL, RLS e `security definer` protegido                   | Design system: só os primitivos que as telas usam                            | Catálogo de componentes                              |
| Bridge de UI com testes de contrato                                              | E2E: 2 fluxos em vez de 4                                                    | Pipeline de produção real (fica escrito e desligado) |
| Testes unitários, de contrato, de integração com SQLite real e pgTAP             | `Result` só na fila, nos serviços e nos adapters                             | Limpeza agendada de ops processadas                  |
| CI real, SemVer, três ambientes configurados                                     | "Descartar alteração" busca a versão do servidor na hora, sem snapshot local |                                                      |

Estimativa: **~13–14h**. Acima das 6–8h, defendido no README como investimento no núcleo crítico, com o tempo real declarado.

### Princípios que guiam as decisões

1. Proporcional ao MVP, preparado para crescer: abstração só onde há troca real prevista (armazenamento, rede, UI lib, backend).
2. Regras críticas no lugar mais confiável: validação de UX no app, regra de negócio e autorização no banco.
3. TypeScript rigoroso de ponta a ponta, com validação em runtime (zod) em toda fronteira de I/O.
4. Testável por construção: módulos recebem dependências por parâmetro; nada de singletons escondidos.
5. Pouco comentário: o código explica o "o quê"; comentários só para o "porquê" de regras não óbvias.

---

## 1. Decisões arquiteturais (ADRs resumidos)

| #      | Decisão                                                                                                                              | Motivo                                                                                                            | Alternativa descartada                                                                                                      |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| ADR-01 | Expo SDK 58 (managed) + Expo Router + TypeScript strict                                                                              | SDK estável atual; APK via EAS sem Android Studio                                                                 | Bare RN: custo de setup nativo sem ganho                                                                                    |
| ADR-02 | Módulos por feature com "hexagonal leve": portas só nas fronteiras de I/O                                                            | Baixo acoplamento onde há troca real; sem cerimônia onde não há                                                   | Clean Architecture completa (use case por classe, presenters): cerimônia desproporcional ao MVP                             |
| ADR-03 | Sync próprio por **outbox de operações** no SQLite, sem lib                                                                          | Requisito explícito; controle total de idempotência, retry e conflito                                             | WatermelonDB/PowerSync: dependência pesada e menos controle                                                                 |
| ADR-04 | Idempotência e controle de versão **no servidor** (`op_id` + `version`)                                                              | Retry seguro mesmo quando a resposta se perde; conflito detectável                                                | Só upsert por UUID: um retry de update bem-sucedido viraria falso conflito                                                  |
| ADR-05 | Escritas da fila via **uma Edge Function em TypeScript** (`sync-push`); pedido e leituras direto (RPC e PostgREST) com tipos gerados | Backend tipado onde há lógica de borda (lote, validação, mapeamento de erro); o resto não precisa de camada extra | Uma Edge Function por operação: peças e latência a mais sem ganho. Nenhuma: perde a camada de backend em TS onde ela agrega |
| ADR-06 | Regras transacionais em **funções SQL** (`apply_ticket_op`, `request_service`)                                                       | Atomicidade (idempotência + versão + escrita numa transação)                                                      | Regras só na Edge Function: sem transação entre várias chamadas                                                             |
| ADR-07 | Contratos (zod + tipos) **compartilhados** entre app e Edge Functions                                                                | Uma fonte de verdade para o formato das operações                                                                 | Tipos duplicados: divergem com o tempo                                                                                      |
| ADR-08 | React Native Paper **atrás de uma camada bridge** (`src/ui`)                                                                         | Telas não conhecem a lib; troca futura por DS próprio muda só a camada                                            | Paper direto nas telas: acoplamento em dezenas de arquivos                                                                  |
| ADR-09 | TanStack Query como camada de leitura para dados locais e remotos                                                                    | Estados de loading/erro padronizados; invalidação por evento                                                      | Estado global (Redux/Zustand): mais código para o mesmo resultado                                                           |
| ADR-10 | Sessão cifrada (AES no `expo-secure-store` + conteúdo no `expo-sqlite/kv-store`)                                                     | Keychain/Keystore guarda a chave; a sessão do Supabase passa de ~2 KB                                             | `localStorage` do expo-sqlite em texto puro                                                                                 |
| ADR-11 | Trunk-based, Conventional Commits, SemVer, três ambientes                                                                            | Simples para 1 pessoa, escala para time                                                                           | Git Flow: cerimônia sem benefício aqui                                                                                      |

---

## 2. Arquitetura

### 2.1 Avaliação das abordagens

| Abordagem                            | Encaixe no contexto                                                                             | Decisão                          |
| ------------------------------------ | ----------------------------------------------------------------------------------------------- | -------------------------------- |
| Layered (camadas horizontais)        | Simples, mas espalha uma feature por várias pastas e incentiva dependências cruzadas            | Usada **dentro** de cada feature |
| MVC                                  | Não combina com React + hooks; o "controller" vira tela                                         | Não                              |
| MVVM                                 | Hooks como view models (`useTicketList` → `{ state, actions }`) funcionam bem                   | Sim, na apresentação             |
| Clean Architecture                   | Boa regra de dependência; cerimônia alta (entidades, use cases, presenters, mappers por camada) | Só a regra de dependência        |
| Hexagonal (ports & adapters)         | Exatamente o que precisamos nas fronteiras: SQLite, rede, conectividade, UI lib                 | Sim, só nas fronteiras de I/O    |
| Feature-Sliced / módulos por feature | Coesão alta, features independentes                                                             | Sim, como organização principal  |

**Resultado:** módulos por feature; dentro de cada um, `domain → application → infrastructure/presentation`; portas apenas onde existe I/O ou troca prevista. Um composition root monta as implementações concretas.

### 2.2 Regra de dependência

```text
presentation ──► application ──► domain
      │               ▲
      └─► ui (design system)      infrastructure ──implementa portas──► application/domain
```

- `domain/`: tipos, regras puras, schemas. Não importa React, Expo, Supabase nem SQLite.
- `application/`: serviços que orquestram casos de uso (ex.: `TicketService.resolve`) e **definem as portas** que precisam.
- `infrastructure/`: implementa as portas (repositórios SQLite, clientes HTTP, NetInfo).
- `presentation/`: hooks (view models) e componentes da feature. Telas em `app/` são finas: compõem e navegam.
- `src/sync/`: módulo independente, genérico por entidade. Não conhece "chamado".
- `src/ui/`: design system. Única pasta que pode importar `react-native-paper`.

Fronteiras garantidas por lint (`import/no-restricted-paths` + `no-restricted-imports`), não só por convenção.

### 2.3 Backend

- **Postgres (Supabase):** schema, RLS, funções transacionais (`apply_ticket_op`, `request_service`), triggers de versão.
- **Edge Function (Deno, TypeScript strict):** `sync-push`. Camada fina: autentica (repassa o JWT do usuário), valida o lote com zod, chama a função SQL em ordem, traduz o resultado para o contrato.
- **Pedido:** `supabase.rpc('request_service', …)` direto do app, com tipos gerados. A regra está toda na função SQL; uma Edge Function aqui seria só repasse.
- **Leituras:** direto no PostgREST (`select` com RLS), tipadas com `supabase gen types typescript`.
- **Evolução prevista:** quando houver integração real com o Gisul (notificar profissional, pagamento), o pedido ganha a Edge Function `request-service`. O app já fala com ele por uma porta (`OrdersGateway`), então a troca é um adapter.
- **Escritas diretas nas tabelas:** bloqueadas. Sem policies de INSERT/UPDATE/DELETE para o app; só as funções escrevem.

### 2.4 Estrutura de pastas

```text
predio-em-dia/
├─ src/
│  ├─ app/                           # rotas Expo Router (telas finas)
│  │  ├─ (auth)/login.tsx
│  │  ├─ (app)/index.tsx             # lista de chamados
│  │  ├─ (app)/tickets/…             # novo, detalhe, editar, profissionais, confirmar
│  │  └─ (app)/orders/[id].tsx
│  ├─ bootstrap/                     # composition root, providers, inicialização do sync
│  ├─ core/                          # erros (AppError, Result), logger, clock, ids, env (zod)
│  ├─ infra/                         # SqlExecutor (porta + adapters), supabase client, NetInfo, secure storage
│  ├─ sync/                          # módulo Offline Queue (seção 4)
│  ├─ features/
│  │  ├─ auth/{domain,application,infrastructure,presentation}
│  │  ├─ tickets/{domain,application,infrastructure,presentation}
│  │  ├─ professionals/{domain,infrastructure,presentation}
│  │  └─ orders/{domain,application,infrastructure,presentation}
│  └─ ui/                            # design system (seção 6)
├─ supabase/
│  ├─ migrations/                    # <timestamp>_tickets, _sync, _catalog_orders
│  ├─ seed.sql
│  ├─ functions/
│  │  ├─ _shared/                    # http, auth, rpc
│  │  │  └─ contracts/               # zod + tipos compartilhados com o app
│  │  └─ sync-push/{index.ts, handler.ts, handler.test.ts, mappers.ts, deno.json}
│  └─ tests/                         # pgTAP
├─ tests/
│  ├─ integration/                   # SQLite real em Node (adapter better-sqlite3)
│  ├─ factories/                     # builders de dados de teste
│  └─ fakes/                         # implementações em memória das portas
├─ e2e/                              # fluxos Maestro (YAML)
├─ docs/adr/                         # ADRs completos, um arquivo por decisão
├─ .github/workflows/
└─ prompt-plan.md
```

Os contratos ficam em `supabase/functions/_shared/contracts` porque o deploy das Edge Functions empacota o que está em `supabase/functions`. O app importa pelo alias `@contracts/*`. Os arquivos de contrato só podem importar `zod`, nada de APIs do Deno ou do React Native. Validado na Etapa 1: o Metro empacota e o Deno checa o mesmo arquivo.

### 2.5 Composition root e injeção de dependências

Sem lib de DI. `src/bootstrap/container.ts` cria as instâncias a partir do ambiente e entrega por um `ServicesProvider`:

```ts
export interface Services {
  tickets: TicketService;
  professionals: ProfessionalsApi;
  orders: OrderService;
  auth: AuthService;
  sync: SyncEngine;
}

export function createServices(env: AppEnv): Services {
  /* monta adapters e serviços */
}
```

Hooks usam `useServices()`. Nos testes, o provider recebe fakes.

### 2.6 Modelo de erro

```ts
export type AppError =
  | { kind: 'network' }
  | { kind: 'unauthorized' }
  | { kind: 'validation'; issues: readonly ValidationIssue[] }
  | { kind: 'conflict'; current: unknown }
  | { kind: 'rule'; code: RuleCode } // ex.: ticket_not_open
  | { kind: 'not_found' }
  | { kind: 'unexpected'; cause: unknown };

export type Result<T, E = AppError> = { ok: true; value: T } | { ok: false; error: E };
```

- Falhas **esperadas** (rede, validação, regra) trafegam como `Result` na fila, nos serviços de aplicação e nos adapters. Hooks e telas recebem o `AppError` já resolvido pelo TanStack Query. Exceção só para bug.
- Adapters convertem erros crus (fetch, Postgres, Supabase) em `AppError`.
- A UI converte `AppError` em mensagem por um catálogo único em pt-BR.

---

## 3. TypeScript rigoroso

### 3.1 App (`tsconfig.json`)

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noImplicitReturns": true,
    "noFallthroughCasesInSwitch": true,
    "forceConsistentCasingInFileNames": true,
    "allowImportingTsExtensions": true,
    "noEmit": true,
    "paths": {
      "@/*": ["./src/*"],
      "@contracts/*": ["./supabase/functions/_shared/contracts/*"]
    }
  }
}
```

`exactOptionalPropertyTypes` fica desligado: gera atrito com os tipos de React Native e Paper. Decisão registrada em ADR.

### 3.2 Lint (typescript-eslint `strict-type-checked`)

- Proibidos: `any` explícito, `@ts-ignore` (só `@ts-expect-error` com descrição), non-null assertion (`!`), promessas soltas (`no-floating-promises`).
- Obrigatórios: `switch-exhaustiveness-check`, `consistent-type-imports`, retorno explícito em funções exportadas de `domain/`, `application/` e `sync/`.
- Fronteiras: `react-native-paper` só em `src/ui/**`; `domain/` não importa `infra/`, `react` nem `expo-*`; `sync/` não importa `features/`.

### 3.3 Tipos de domínio

- IDs com marca (branded types): `type TicketId = string & { readonly __brand: 'TicketId' }`. Impede trocar `TicketId` por `ProfessionalId`.
- Uniões literais em vez de `string` (`TicketStatus`, `Urgency`, `Category`) e `as const` nas listas.
- Dinheiro sempre em centavos (`type Cents = number & { readonly __brand: 'Cents' }`).

### 3.4 Validação em runtime nas fronteiras

zod em: variáveis de ambiente, linhas lidas do SQLite, respostas do Supabase, payloads das Edge Functions, formulários. Tipos inferidos (`z.infer`) em vez de interfaces duplicadas.

### 3.5 Backend

- Edge Functions em Deno com `deno check` e `deno lint` no CI; `strict` é o padrão do Deno.
- Tipos do banco gerados (`supabase gen types typescript --local`) e versionados em `src/infra/supabase/database.types.ts`. O CI falha se o arquivo gerado divergir do versionado.

---

## 4. Módulo Offline Queue (`src/sync`)

### 4.1 Objetivo e garantias

O módulo leva para o servidor, de forma confiável, toda alteração feita offline, e traz as mudanças do servidor sem perder trabalho local. Ele é genérico: cada entidade sincronizável registra um adapter.

**Invariantes (cada um com teste próprio):**

| #   | Invariante                                                                              |
| --- | --------------------------------------------------------------------------------------- |
| I1  | Toda alteração local e sua operação na fila são gravadas na **mesma transação** SQLite. |
| I2  | Uma entidade com operação pendente **nunca** é sobrescrita pelo pull.                   |
| I3  | Uma operação só sai da fila depois do ack do servidor (`applied` ou `duplicate`).       |
| I4  | O `op_id` é estável entre tentativas: reenviar é seguro.                                |
| I5  | A ordem das operações de uma mesma entidade é preservada.                               |
| I6  | O cursor do pull avança na mesma transação que aplica a página.                         |
| I7  | Nenhuma operação é descartada sem ação explícita do usuário (salvo coalescência).       |

### 4.2 Componentes e portas

```text
┌──────────────────────────── src/sync ─────────────────────────────┐
│ SyncEngine (fachada: start, stop, syncNow, flushEntity, status$)  │
│   ├─ QueueProcessor   envia lotes, aplica acks, agenda retries    │
│   ├─ PullProcessor    busca mudanças por cursor e aplica          │
│   ├─ RetryPolicy      classifica erro e calcula o próximo horário │
│   ├─ Coalescer        funde operações pendentes da mesma entidade │
│   └─ EntityRegistry   adapters por entidade (ticket, …)           │
│ Portas: OutboxStore, SyncTransport, ConnectivityMonitor,          │
│         SqlExecutor, Clock, Scheduler, Logger                      │
└───────────────────────────────────────────────────────────────────┘
```

```ts
export interface SyncEntityAdapter<TLocal, TRecord> {
  readonly entity: EntityName; // 'ticket'
  hasPendingOps(tx: SqlTx, id: string): Promise<boolean>;
  applyAck(tx: SqlTx, record: TRecord): Promise<void>; // atualiza server_version
  applyRemote(tx: SqlTx, record: TRecord): Promise<void>;
  discardLocal(tx: SqlTx, id: string, serverRecord: TRecord | null): Promise<void>;
  resolveConflict(op: PendingOp, current: TRecord | null, local: TLocal | null): ConflictDecision;
}
```

Adicionar uma entidade nova = escrever um adapter e registrar. O engine não muda (OCP).

### 4.3 Armazenamento local da fila

```sql
CREATE TABLE outbox (
  seq             INTEGER PRIMARY KEY AUTOINCREMENT,   -- ordem global
  op_id           TEXT NOT NULL UNIQUE,                -- chave de idempotência (UUID v4)
  entity          TEXT NOT NULL,
  entity_id       TEXT NOT NULL,
  kind            TEXT NOT NULL CHECK (kind IN ('create', 'update', 'delete')),
  payload         TEXT NOT NULL,                       -- JSON: dados (create) ou patch (update)
  base_version    INTEGER,                             -- versão do servidor assumida pelo patch
  status          TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'in_flight', 'failed')),
  attempts        INTEGER NOT NULL DEFAULT 0,
  next_attempt_at INTEGER NOT NULL DEFAULT 0,          -- epoch ms
  last_error      TEXT,
  created_at      INTEGER NOT NULL
);
CREATE INDEX idx_outbox_ready  ON outbox (status, next_attempt_at, seq);
CREATE INDEX idx_outbox_entity ON outbox (entity, entity_id, seq);
```

Na tabela `tickets` local entra `server_version INTEGER` (nulo se nunca sincronizou). O estado de sync exibido na UI é **derivado** da fila (existe op? qual status?), não uma flag duplicada que pode divergir.

### 4.4 Ciclo de vida de uma operação

```text
enqueue ─► pending ─► in_flight ─► (ack applied/duplicate) ─► removida
               ▲          │
               │          ├─ erro temporário ─► pending (next_attempt_at no futuro)
               │          ├─ conflito ─► resolver ─► nova op rebaseada (pending) ou descarte
               │          └─ erro definitivo ─► failed (usuário: tentar de novo | descartar)
               └──────── boot: in_flight órfão volta para pending (seguro por I4)
```

### 4.5 Coalescência (antes de enfileirar)

Só funde com a **última op pendente** da mesma entidade. Op em `in_flight` nunca é alterada.

| Pendente                  | Nova     | Resultado                                                           |
| ------------------------- | -------- | ------------------------------------------------------------------- |
| create                    | update   | create com os dados fundidos                                        |
| create                    | delete   | remove o create e apaga a linha local (nunca existiu no servidor)   |
| update                    | update   | update com os patches fundidos; mantém o `base_version` do primeiro |
| update                    | delete   | delete com o `base_version` do update                               |
| delete                    | qualquer | erro de programação (a UI não permite editar excluído)              |
| nenhuma ou só `in_flight` | qualquer | nova op no fim da fila                                              |

Efeito colateral útil: "Desfazer exclusão" no snackbar remove o delete pendente e restaura a linha, sem ida ao servidor.

### 4.6 Processamento, concorrência e ordem

- **Single-flight:** uma única execução do `QueueProcessor` por vez (mutex por promessa). Gatilhos concorrentes viram "rodar de novo ao terminar".
- **Lotes:** até 25 ops prontas (`pending` e `next_attempt_at <= agora`), em ordem de `seq`, num único `POST /sync-push`. O servidor processa em ordem e responde por op.
- **Bloqueio por entidade:** se uma op de uma entidade falha ou entra em backoff, as seguintes **da mesma entidade** esperam; as de outras entidades seguem.
- **Ack com rebase:** ao confirmar a op N de uma entidade, as ops pendentes posteriores da mesma entidade recebem `base_version = versão nova`. Elas foram criadas sobre o estado local que já incluía N.
- **Gatilhos:** enfileiramento (debounce de 500 ms), conexão voltando (`isInternetReachable`), app em primeiro plano, puxar para atualizar, e um timer para o próximo `next_attempt_at`.
- **Fora do escopo do MVP:** sync em segundo plano com o app fechado (registrado como próximo passo).

### 4.7 Estratégia de retry

| Erro               | Classificação | Ação                                                                                                           |
| ------------------ | ------------- | -------------------------------------------------------------------------------------------------------------- |
| Sem conexão        | Espera        | Processador pausa; **não** conta tentativa; retoma quando a conexão volta                                      |
| Timeout, 5xx, 429  | Temporário    | Backoff exponencial com jitter total: `random(0, min(5 min, 2 s × 2^tentativas))`; após 8 tentativas, `failed` |
| 401                | Sessão        | Tenta renovar a sessão uma vez; se falhar, pausa a fila e pede login. **Nunca** descarta ops                   |
| 422, regra violada | Definitivo    | `failed`; a entidade mostra erro com "tentar de novo" e "descartar alteração"                                  |
| 409 conflito       | Conflito      | Vai para o resolvedor (4.9)                                                                                    |

`RetryPolicy` é uma função pura `(erro, tentativas, agora) → Decisão`, testada com relógio falso.

### 4.8 Idempotência no servidor

- Cada op carrega `op_id`. A função `apply_ticket_op` grava o resultado em `sync_processed_ops` **na mesma transação** da escrita.
- Reenvio do mesmo `op_id` devolve o resultado guardado com status `duplicate`. O app trata `duplicate` igual a `applied`.
- Isso cobre o caso clássico: servidor aplicou, resposta se perdeu, app reenvia. Sem isso, o reenvio de um update daria falso conflito de versão.
- Conflitos e rejeições **não** são gravados como processados; o rebase gera um `op_id` novo.
- Limpeza de registros com mais de 30 dias: job agendado (próximo passo).

### 4.9 Conflitos

Detecção por versão otimista: `update`/`delete` só aplicam se `tickets.version = base_version`. Senão, o servidor responde `conflict` com a linha atual.

Política do `TicketConflictResolver` (Strategy, trocável por entidade), em ordem:

1. **Servidor excluiu** → vence a exclusão; edição local descartada; aviso "Chamado excluído em outro aparelho".
2. **Campos que o servidor controla vencem.** `assigned_professional_name` nunca sai do app; `status` local é mantido só se a transição a partir do status do servidor for válida (`canTransition`), senão é retirado do patch e o usuário é avisado.
3. **O restante do patch local é reaplicado** sobre a versão do servidor e reenfileirado com `base_version` novo e `op_id` novo.

Resultado: determinístico, explicável em uma frase ("a exclusão e o servidor mandam no que é dele; o resto do que você editou é mantido") e coberto por testes de tabela.

Limite conhecido: duas edições do mesmo campo em aparelhos diferentes → vence a que sincronizar por último. Merge campo a campo com histórico é próximo passo.

### 4.10 Pull

- Paginação por cursor composto `(updated_at, id)`: `updated_at > c OR (updated_at = c AND id > cid)`, 200 por página, incluindo excluídos.
- Cada página: em uma transação, aplica as linhas sem op pendente (I2) e salva o cursor (I6).
- Roda depois que a fila esvazia, no foreground e no puxar para atualizar.
- Resync completo (cursor zerado) quando a versão do schema local muda.

### 4.11 Optimistic UI e consistência

- `TicketService` grava a entidade e a op numa transação, emite `entityChanged('ticket', id)` e retorna na hora. A UI já mostra a mudança.
- TanStack Query invalida as queries afetadas ao receber o evento. O SyncEngine emite o mesmo evento quando aplica acks e pulls.
- Falha definitiva: a mudança continua visível com selo de erro e duas saídas. "Tentar de novo" volta a op para `pending`. "Descartar" busca a versão atual no servidor (falha definitiva só acontece online), aplica localmente e remove as ops da entidade; se o chamado nunca existiu no servidor, apaga a linha local.
- Logout: se houver ops, o app avisa quantas; ao confirmar, apaga tabelas, fila e cursor.

### 4.12 Integração com o pedido ao Gisul

O pedido é online e passa por `request_service`, fora da fila. Dois cuidados:

1. **Chamado ainda não sincronizado.** Antes de chamar a função, o `OrderService` pede ao SyncEngine `flushEntity('ticket', id)`: sobe as ops pendentes daquele chamado e espera o ack. Se não conseguir (ex.: falha definitiva), o pedido não é feito e a tela explica o motivo. Sem isso, a função responderia "chamado não encontrado" para um chamado criado offline.
2. **O pedido muda a versão do chamado.** Depois do sucesso, o app roda um pull para trazer `status = in_progress` e o nome do profissional. Se surgir uma edição local feita no meio, ela cai em conflito e a regra 2 da seção 4.9 resolve (o servidor manda no `status`). Este caso tem teste próprio.

### 4.13 Estado observável

```ts
export type SyncStatus =
  | { phase: 'idle'; pending: number }
  | { phase: 'syncing'; pending: number }
  | { phase: 'offline'; pending: number }
  | { phase: 'paused'; reason: 'unauthorized' }
  | { phase: 'error'; pending: number; failed: number };
```

Alimenta o indicador global no cabeçalho e o banner de offline.

### 4.14 Cenários extremos cobertos

| Cenário                                             | Comportamento                                                                                  |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| App morto no meio do envio                          | Boot devolve `in_flight` para `pending`; reenvio é idempotente                                 |
| Resposta perdida após o servidor aplicar            | Reenvio recebe `duplicate`; op sai da fila                                                     |
| Edição durante o envio                              | Nova op é enfileirada (não funde com `in_flight`); ack faz rebase dela                         |
| Criar e excluir offline                             | Coalescência elimina as duas; nada vai ao servidor                                             |
| Token expirado offline                              | App abre com dados locais; renovação só quando houver rede                                     |
| Fila grande (centenas de ops)                       | Lotes de 25; UI mostra contagem; índices garantem consulta rápida                              |
| Relógio do aparelho errado                          | Cursor e versões usam só o servidor; horário local só serve para ordenar a fila                |
| Chamar profissional para chamado criado offline     | `flushEntity` sobe o chamado antes; se falhar, o pedido não é feito e a tela explica           |
| Edição local pendente quando o pedido muda o status | Conflito resolvido pela regra 2: servidor mantém `in_progress`, o resto da edição é preservado |

---

## 5. Backend: mudanças no schema e funções

### 5.1 Migração `0002_sync.sql`

```sql
alter table public.tickets add column version integer not null default 1;

create or replace function public.bump_ticket_version()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.version := old.version + 1;
  new.updated_at := now();
  return new;
end;
$$;

create trigger tickets_bump_version
  before update on public.tickets
  for each row execute function public.bump_ticket_version();

create table public.sync_processed_ops (
  op_id        uuid primary key,
  user_id      uuid not null references auth.users (id) on delete cascade,
  result       jsonb not null,
  processed_at timestamptz not null default now()
);
alter table public.sync_processed_ops enable row level security;  -- sem policies: só funções

create or replace function public.ticket_transition_allowed(p_from text, p_to text)
returns boolean language sql immutable as $$
  select p_from = p_to
      or (p_from, p_to) in (('open', 'resolved'), ('in_progress', 'resolved'), ('resolved', 'open'));
$$;
```

As policies de INSERT/UPDATE em `tickets` são removidas. O app só lê pela RLS de SELECT; toda escrita passa por `apply_ticket_op` ou `request_service`.

### 5.2 `apply_ticket_op`

```sql
create or replace function public.apply_ticket_op(p_op jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid    uuid  := auth.uid();
  v_op_id  uuid  := (p_op->>'opId')::uuid;
  v_id     uuid  := (p_op->>'entityId')::uuid;
  v_kind   text  := p_op->>'kind';
  v_base   int   := (p_op->>'baseVersion')::int;
  v_data   jsonb := coalesce(p_op->'data', p_op->'patch', '{}'::jsonb);
  v_row    public.tickets;
  v_result jsonb;
begin
  if v_uid is null then raise exception 'unauthenticated'; end if;

  select result into v_result from public.sync_processed_ops
   where op_id = v_op_id and user_id = v_uid;
  if found then
    return v_result || '{"status": "duplicate"}'::jsonb;
  end if;

  if v_kind = 'create' then
    insert into public.tickets (id, user_id, title, description, location, category, urgency)
    values (v_id, v_uid, v_data->>'title', v_data->>'description', v_data->>'location',
            v_data->>'category', v_data->>'urgency')
    on conflict (id) do nothing
    returning * into v_row;

    if v_row.id is null then
      select * into v_row from public.tickets where id = v_id and user_id = v_uid;
      return jsonb_build_object('opId', v_op_id, 'status', 'conflict',
        'current', case when v_row.id is null then null else to_jsonb(v_row) end);
    end if;
  else
    select * into v_row from public.tickets
     where id = v_id and user_id = v_uid
     for update;

    if v_row.id is null or v_row.version <> v_base or v_row.deleted_at is not null then
      return jsonb_build_object('opId', v_op_id, 'status', 'conflict',
        'current', case when v_row.id is null then null else to_jsonb(v_row) end);
    end if;

    if v_kind = 'delete' then
      if v_row.status = 'in_progress' then
        return jsonb_build_object('opId', v_op_id, 'status', 'rejected',
          'code', 'ticket_in_progress', 'retryable', false);
      end if;
      update public.tickets set deleted_at = now() where id = v_id returning * into v_row;
    else
      if v_data ? 'status' and (
           v_data->>'status' = 'in_progress'
           or not public.ticket_transition_allowed(v_row.status, v_data->>'status')) then
        return jsonb_build_object('opId', v_op_id, 'status', 'rejected',
          'code', 'invalid_transition', 'retryable', false);
      end if;

      -- "chave presente" distingue "definir como null" de "não alterar"
      update public.tickets set
        title       = case when v_data ? 'title'       then v_data->>'title'       else title end,
        description = case when v_data ? 'description' then v_data->>'description' else description end,
        location    = case when v_data ? 'location'    then v_data->>'location'    else location end,
        category    = case when v_data ? 'category'    then v_data->>'category'    else category end,
        urgency     = case when v_data ? 'urgency'     then v_data->>'urgency'     else urgency end,
        status      = case when v_data ? 'status'      then v_data->>'status'      else status end,
        resolved_at = case
                        when not v_data ? 'status' then resolved_at
                        when v_data->>'status' = 'resolved' then now()
                        else null
                      end,
        resolution_cost_cents = case when v_data ? 'resolutionCostCents'
                                     then (v_data->>'resolutionCostCents')::int
                                     else resolution_cost_cents end,
        resolution_note = case when v_data ? 'resolutionNote'
                               then v_data->>'resolutionNote'
                               else resolution_note end
      where id = v_id
      returning * into v_row;
    end if;
  end if;

  v_result := jsonb_build_object('opId', v_op_id, 'status', 'applied', 'record', to_jsonb(v_row));
  insert into public.sync_processed_ops (op_id, user_id, result) values (v_op_id, v_uid, v_result);
  return v_result;
end;
$$;

revoke execute on function public.apply_ticket_op(jsonb) from public, anon;
grant execute on function public.apply_ticket_op(jsonb) to authenticated;
```

Violação de `check` (ex.: título curto) gera exceção; a Edge Function devolve `rejected` com `validation_failed`. `request_service` segue o desenho do documento de requisitos e é chamada direto pelo app via `supabase.rpc`, atrás da porta `OrdersGateway`.

### 5.3 Contratos compartilhados (trecho)

```ts
// supabase/functions/_shared/contracts/sync.ts
import { z } from 'zod';

const Base = z.object({ opId: z.uuid(), entity: z.literal('ticket'), entityId: z.uuid() });

export const TicketOp = z.discriminatedUnion('kind', [
  Base.extend({ kind: z.literal('create'), data: TicketCreateData }),
  Base.extend({
    kind: z.literal('update'),
    baseVersion: z.number().int().positive(),
    patch: TicketPatch,
  }),
  Base.extend({ kind: z.literal('delete'), baseVersion: z.number().int().positive() }),
]);

export const SyncPushRequest = z.object({ ops: z.array(TicketOp).min(1).max(25) });

export const OpResult = z.discriminatedUnion('status', [
  z.object({ opId: z.uuid(), status: z.literal('applied'), record: TicketRecord }),
  z.object({ opId: z.uuid(), status: z.literal('duplicate'), record: TicketRecord }),
  z.object({ opId: z.uuid(), status: z.literal('conflict'), current: TicketRecord.nullable() }),
  z.object({
    opId: z.uuid(),
    status: z.literal('rejected'),
    code: z.string(),
    retryable: z.boolean(),
  }),
]);

export const SyncPushResponse = z.object({ results: z.array(OpResult) });
export type TicketOp = z.infer<typeof TicketOp>;
export type OpResult = z.infer<typeof OpResult>;
```

### 5.4 Edge Function `sync-push` (esqueleto)

```ts
import { SyncPushRequest, type SyncPushResponse } from '../_shared/contracts/sync.ts';
import { createUserClient } from '../_shared/auth.ts';
import { json, problem } from '../_shared/http.ts';
import { toOpResult, toRejected } from './mappers.ts';

Deno.serve(async (req) => {
  const client = createUserClient(req);
  if (!client) return problem(401, 'unauthenticated');

  const parsed = SyncPushRequest.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return problem(422, 'invalid_request', parsed.error.issues);

  const results: SyncPushResponse['results'] = [];
  for (const op of parsed.data.ops) {
    const { data, error } = await client.rpc('apply_ticket_op', { p_op: op });
    results.push(error ? toRejected(op.opId, error) : toOpResult(data));
  }
  return json<SyncPushResponse>({ results });
});
```

As ops são processadas em sequência de propósito: a ordem por entidade importa (I5). `toOpResult` converte a linha (snake_case) para o contrato (camelCase) e valida com zod.

---

## 6. Design system e camada bridge (`src/ui`)

### 6.1 Por que a bridge vale a pena agora

O Paper estável é a 5.15.x; a 6.0 está em alpha com mudanças que quebram compatibilidade (props de acessibilidade renomeadas, TextInput reescrito, ToggleButton removido). Com a bridge, essa migração, ou a troca por um DS próprio, muda só `src/ui`.

### 6.2 Estrutura

```text
src/ui/
├─ tokens/          # cores, espaçamento (escala de 4), raios, tipografia, elevação, motion
├─ theme/           # AppTheme (nossos tokens), ThemeProvider, useAppTheme
│  └─ adapters/paper-theme.ts   # AppTheme → MD3Theme do Paper
├─ primitives/      # bridges da lib, um por pasta (só os que as 7 telas usam)
│  ├─ Button/{Button.types.ts, Button.paper.tsx, Button.test.tsx, index.ts}
│  ├─ Text/ TextField/ Select/ Chip/ Card/ Dialog/ Snackbar/
│  ├─ Skeleton/ Fab/ SegmentedControl/ SearchField/ Icon/
├─ patterns/        # composições nossas: Screen, ScreenState, EmptyState, ErrorState,
│                   # OfflineBanner, SyncStatusBadge, ConfirmDialog, FormField (react-hook-form)
├─ feedback/        # FeedbackProvider + useFeedback() (snackbar)
└─ index.ts         # API pública: única porta de entrada para as telas
```

São 13 primitivos e 8 patterns, exatamente o que as 7 telas usam. Componente novo nasce quando uma tela precisar dele.

### 6.3 Contrato de um primitivo

```ts
// Button.types.ts
export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  size?: 'md' | 'lg';
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  testID?: string;
}
```

```tsx
// Button.paper.tsx
const MODE: Record<ButtonVariant, 'contained' | 'outlined' | 'text'> = {
  primary: 'contained',
  secondary: 'outlined',
  tertiary: 'text',
  danger: 'contained',
};

export function Button(props: ButtonProps): React.JSX.Element {
  const {
    label,
    onPress,
    variant = 'primary',
    size = 'md',
    icon,
    loading = false,
    disabled = false,
    fullWidth = false,
    accessibilityHint,
    testID,
  } = props;
  const theme = useAppTheme();

  return (
    <PaperButton
      mode={MODE[variant]}
      onPress={onPress}
      icon={icon}
      loading={loading}
      disabled={disabled || loading}
      buttonColor={variant === 'danger' ? theme.colors.danger : undefined}
      contentStyle={{ minHeight: size === 'lg' ? 52 : 44 }}
      style={fullWidth ? { alignSelf: 'stretch' } : undefined}
      accessibilityHint={accessibilityHint}
      testID={testID}
    >
      {label}
    </PaperButton>
  );
}
```

```ts
// index.ts — trocar de lib = trocar esta linha
export { Button } from './Button.paper';
export type { ButtonProps, ButtonVariant } from './Button.types';
```

### 6.4 Regras da camada

- Props são **semânticas** (`variant`, `size`, `tone`), nunca as da lib (`mode`, `buttonColor`).
- Sem repasse de props (`...rest`) para o componente da lib: a API pública não vaza tipos do Paper.
- `IconName` é uma união nossa com os ícones usados, não a string livre da lib.
- Tokens são a fonte de verdade; o tema do Paper é **derivado** deles por um adapter.
- Testes dos primitivos testam **a nossa API** (texto, papel de acessibilidade, `onPress`, `disabled`, `loading`) pelo Testing Library, nunca detalhes internos do Paper. Ao trocar a lib, os mesmos testes viram o contrato do DS novo.
- Próximo passo documentado: um catálogo de componentes só em development (rota `(dev)`), quando o número de primitivos justificar.

### 6.5 SOLID aplicado

| Princípio | Onde aparece                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| S         | Cada primitivo, cada serviço e cada parte do sync tem uma responsabilidade (RetryPolicy só decide; Coalescer só funde)          |
| O         | Entidade nova no sync = adapter novo; estratégia de conflito nova = classe nova; lib de UI nova = arquivos `*.custom.tsx` novos |
| L         | `OutboxStore` SQLite e em memória passam pela mesma suíte de testes de contrato                                                 |
| I         | Portas pequenas (`ConnectivityMonitor` = `isOnline` + `subscribe`); props de UI enxutas                                         |
| D         | Engine, serviços e telas dependem de portas; o composition root decide as implementações                                        |

### 6.6 Caminho para o DS próprio da empresa

1. Os tokens já são nossos: o DS próprio começa reaproveitando `src/ui/tokens`.
2. Para cada primitivo, cria-se `X.custom.tsx` que implementa o mesmo `X.types.ts` e passa nos mesmos testes.
3. Troca-se o export em `index.ts`, um componente por vez (migração incremental, sem big bang).
4. Quando nenhum `*.paper.tsx` for exportado, remove-se o Paper e o adapter de tema.
5. No futuro, `src/ui` pode virar um pacote (`@gisul/ui`) compartilhado entre apps.

---

## 7. Experiência do usuário

| Estado                  | Como                                                                       | Onde                                                              |
| ----------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Skeleton                | Primitivo `Skeleton` com pulso de opacidade; respeita "reduzir movimento"  | Primeira carga da lista, busca de profissionais, resumo do pedido |
| Carregando em ação      | `loading` nos botões; formulário travado durante o envio                   | Login, confirmar pedido                                           |
| Desabilitado com motivo | `disabled` + texto de ajuda explicando por quê                             | "Chamar profissional" offline ou com chamado não aberto           |
| Pendente de sync        | `SyncStatusBadge` por item (pendente, enviando, falhou) + contador global  | Lista e detalhe                                                   |
| Falha com saída         | "Tentar de novo" e "Descartar alteração"                                   | Item com op `failed`                                              |
| Feedback                | Snackbar via `useFeedback()`; "Desfazer" na exclusão                       | Salvar, excluir, resolver, conflito resolvido                     |
| Offline                 | `OfflineBanner` fixo + experiência igual para chamados                     | Telas logadas                                                     |
| Otimista                | Criar, editar, resolver e excluir aparecem na hora                         | Chamados                                                          |
| Transições              | Animações de entrada e saída de itens (Reanimated, já incluso no template) | Lista                                                             |

O que **não** é otimista: o pedido ao Gisul. Ele depende da resposta do servidor (validação de regra), então mostra loading e só navega após sucesso.

---

## 8. Estratégia de testes

### 8.1 Pirâmide e ferramentas

| Nível            | Ferramenta                                             | Alvo                                                                                                      | Onde                              |
| ---------------- | ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | --------------------------------- |
| Unitário         | Jest (jest-expo)                                       | Domínio, RetryPolicy, Coalescer, ConflictResolver, mappers, schemas, primitivos de UI                     | `*.test.ts(x)` ao lado do arquivo |
| Contrato         | Jest                                                   | Mesma suíte rodando contra `OutboxStore` SQLite e em memória                                              | `src/sync/**/contract.test.ts`    |
| Integração local | Jest + adapter `better-sqlite3` da porta `SqlExecutor` | Repositório + fila + transações com SQL real e migrações reais                                            | `tests/integration/local`         |
| Banco            | pgTAP (`supabase test db`)                             | RLS entre dois usuários, `apply_ticket_op` (idempotência, versão, rejeições), `request_service`, triggers | `supabase/tests`                  |
| Edge Functions   | `deno test`                                            | Validação, mapeamento de erros, ordem de processamento                                                    | `supabase/functions/**/*.test.ts` |
| E2E              | Maestro (Android)                                      | Fluxos principais, incluindo modo avião                                                                   | `e2e/*.yaml`                      |

A porta `SqlExecutor` é mínima (`run`, `all`, `first`, `transaction`) justamente para permitir o adapter `better-sqlite3` nos testes. Diferenças de comportamento com o `expo-sqlite` são cobertas pelo E2E.

### 8.2 Casos obrigatórios por módulo crítico

- **Sync:** os invariantes I1–I7; todos os cenários da tabela 4.14; coalescência (tabela 4.5 inteira); retry com relógio falso; rebase após ack; conflito com cada regra da política; `flushEntity` antes do pedido.
- **Autenticação:** armazenamento cifrado (gravar, ler, remover, conteúdo corrompido); logout limpa tudo; 401 pausa a fila sem perder ops.
- **Persistência:** migrações sobem do zero; repositório respeita transação (falha no meio não deixa entidade sem op).
- **Backend:** reenvio do mesmo `op_id` devolve `duplicate` sem efeito; usuário B não lê nem escreve dados de A; transição `in_progress` pelo app é recusada.

### 8.3 Fluxos E2E (Maestro)

1. **Offline ponta a ponta:** login → modo avião (`setAirplaneMode: enabled`) → criar, editar e resolver chamados → fechar e reabrir o app → voltar online → selos somem.
2. **Pedido:** criar chamado offline → voltar online → buscar profissional → confirmar → conferir protocolo e status "em andamento".

Login e logout ficam cobertos dentro do fluxo 1 e por testes de integração da sessão.

O comando de modo avião do Maestro só funciona no Android; no iOS ele passa sem efeito, então o fluxo offline roda no emulador Android.

### 8.4 Regras contra testes frágeis

- Buscar por papel e texto acessível, nunca por estrutura interna ou snapshot.
- Builders em `tests/factories` (`aTicket().resolved().build()`), sem fixtures gigantes.
- Relógio, ids e rede sempre injetados; nenhum `setTimeout` real nos testes unitários.
- Cobertura mínima no CI: `src/sync` e `features/*/domain` 90% de linhas e branches; resto sem meta rígida.

---

## 9. Versionamento, ambientes e CI/CD

### 9.1 Versionamento

- **SemVer** em `package.json` (fonte única). `app.config.ts` lê a versão.
- `runtimeVersion` com política `appVersion`: atualização OTA só alcança builds compatíveis.
- `versionCode`/`buildNumber` incrementados pelo EAS (`appVersionSource: remote` + `autoIncrement`).
- MAJOR: quebra de contrato com o backend ou migração destrutiva; MINOR: funcionalidade; PATCH: correção.

### 9.2 Branches e commits

- **Trunk-based:** `main` protegida; branches curtas `feat/…`, `fix/…`, `chore/…`, `test/…`.
- PR obrigatório com CI verde; squash merge com título em Conventional Commits.
- Tags `vX.Y.Z` disparam o fluxo de release.
- Changelog gerado a partir dos commits (release-please configurado, disparo manual por enquanto).

### 9.3 Ambientes

| Ambiente    | Backend                           | Build                                | Canal OTA    | Identificador         |
| ----------- | --------------------------------- | ------------------------------------ | ------------ | --------------------- |
| development | Supabase local (`supabase start`) | dev client                           | —            | `com.predioemdia.dev` |
| homologação | Projeto Supabase `hml`            | APK `preview` (distribuição interna) | `preview`    | `com.predioemdia.hml` |
| produção    | Projeto Supabase `prod`           | AAB/IPA `production`                 | `production` | `com.predioemdia`     |

`APP_ENV` define nome, identificador e variáveis no `app.config.ts`. Segredos e variáveis por ambiente ficam no EAS (environments) e nos GitHub Environments.

### 9.4 Pipelines (GitHub Actions)

**`ci.yml`** (todo PR e push na `main`):

1. `app`: `npm ci` → `typecheck` → `lint` → testes unitários e de integração local com cobertura.
2. `backend`: `deno check` e `deno lint` da function → `deno test` → `supabase start` → `supabase db reset` → `supabase test db` → checagem de divergência dos tipos gerados.

Homologação é real desde o início: o APK entregue ao avaliador sai do perfil `preview` apontando para o projeto `hml`. Produção existe na configuração (`app.config.ts`, `eas.json`), mas nenhum projeto de produção é criado.

**`release.yml`** (tag `v*`), escrito e desligado, protegido por `if: vars.CD_ENABLED == 'true'`:

1. `supabase db push` e `supabase functions deploy` no ambiente alvo.
2. `eas build --profile production --non-interactive`.
3. `eas submit` (desligado até existirem contas de loja).

**`preview.yml`** (disparo manual): migrações e function em `hml`, `eas update --channel preview`. Manual porque o deploy de homologação é feito poucas vezes durante o desafio.

Quando o CD for ativado, basta ligar a variável e cadastrar os segredos; os passos já estão escritos.

---

## 10. Convenções de código

- Nomes em inglês no código; textos de UI em pt-BR num catálogo único.
- Componentes e hooks em arquivos próprios; um export público por módulo via `index.ts`.
- Comentário só para regra não óbvia ou decisão com contexto (ex.: por que `security definer`).
- Nenhuma dependência nova sem motivo registrado neste plano.
- Funções puras sempre que possível; efeitos colaterais concentrados em serviços e adapters.

---

## 11. Etapas de execução

Cada etapa termina com: critérios de pronto atendidos, CI verde e a revisão crítica da seção 12 registrada no registro de decisões (seção 14).

| Etapa | Entrega                                                                                                                                                 | Pronto quando                                                                             | Estimativa |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| 1     | Fundação (detalhada em 11.1)                                                                                                                            | CI verde com um teste de cada tipo; os dois spikes registrados                            | 2h         |
| 2     | Design system: tokens, tema, adapter do Paper, 13 primitivos, 8 patterns, `useFeedback`                                                                 | Testes de contrato dos primitivos verdes; nenhuma importação do Paper fora de `src/ui`    | 1h45       |
| 3     | Autenticação: sessão cifrada, login, guard de rotas, logout com limpeza e aviso de pendências                                                           | Login persiste offline; testes de sessão verdes                                           | 1h         |
| 4     | Chamados locais: domínio, porta `SqlExecutor` + adapters (expo-sqlite e better-sqlite3), migrações, repositório, `TicketService`, telas, UI otimista    | CRUD completo offline com estados de tela; integração local verde                         | 2h30       |
| 5     | Offline Queue: outbox, agrupamento, processador, retry, conflito, pull, `flushEntity`, `sync-push`, pgTAP de idempotência                               | Invariantes I1–I7 testados; roteiro manual offline passa                                  | 3h30       |
| 6     | Profissionais e pedidos: busca com estados, confirmação, `request_service` via `OrdersGateway`, resumo                                                  | Pedido de chamado criado offline funciona após reconectar                                 | 1h30       |
| 7     | Revisão visual e de texto: guia de escrita, contraste e tokens (tipografia, elevação, cores de estado), cartões, listas, detalhe, estados vazios, login | Checklist de UI aplicado nas telas reais; textos revisados pelo guia; contraste AA medido | 1h30       |
| 8     | E2E e endurecimento: 2 fluxos Maestro, cenários extremos, acessibilidade, revisão de segurança                                                          | Fluxos verdes no emulador Android                                                         | 1h         |
| 9     | Entrega: APK de homologação, README com os 5 itens do PDF e o tempo real gasto, ADRs, vídeo curto                                                       | APK instalado num aparelho limpo                                                          | 45min      |

**Total estimado: ~15h30.** (A etapa 7 entrou depois do plano original, a pedido, antes do E2E: os fluxos do Maestro dependem dos textos e rótulos finais.)

### 11.1 Etapa 1 em detalhe

**Spikes (primeira hora, antes de qualquer outra coisa):**

1. **Paper no SDK 58.** Instalar `react-native-paper` e dependências, rodar `npx expo-doctor`, renderizar uma tela com botão, campo de texto e diálogo no Android e no iOS. Se falhar: registrar e seguir com primitivos próprios simples atrás da mesma bridge.
2. **Contrato compartilhado.** Um arquivo em `supabase/functions/_shared/contracts` importado pelo app (Metro, alias `@contracts`) e pela Edge Function (Deno, import map). Rodar `supabase functions serve` e chamar do app. Se o empacotamento falhar: gerar uma cópia do contrato no build da function por script e checar divergência no CI.

**Tarefas:**

- [x] `npx create-expo-app@latest predio-em-dia --template default@sdk-58`; limpar o exemplo; `.gitignore`, `.env.example`, README inicial.
- [x] `tsconfig.json` da seção 3.1; aliases `@/` e `@contracts/` resolvendo no Metro e no Jest.
- [x] ESLint com `typescript-eslint` `strict-type-checked`, regras de fronteira (seção 3.2) e Prettier; scripts `typecheck`, `lint`, `test`, `format`.
- [x] `app.config.ts` com `APP_ENV` (`development`, `preview`, `production`): nome, identificador, variáveis; validação das variáveis com zod no boot.
- [x] `eas.json` com os perfis `development`, `preview` (APK) e `production`; `appVersionSource: remote`.
- [x] `supabase init`; migrações `0001_schema.sql` (tabelas, `version`, RLS só de leitura), `0002_sync.sql` (seção 5), `0003_orders.sql` (`request_service`); `seed.sql`; `supabase db reset` limpo.
- [x] `supabase gen types typescript --local` para `src/infra/supabase/database.types.ts`.
- [x] Esqueleto da Edge Function `sync-push` com `deno.json`, handler separado do `Deno.serve` para teste.
- [x] Jest (`jest-expo`) + Testing Library; um teste unitário (`canTransition`), um `deno test` e um pgTAP (RLS entre dois usuários).
- [x] `.github/workflows/ci.yml` com os jobs `app` e `backend` (seção 9.4); `release.yml` e `preview.yml` escritos e desligados.
- [x] `docs/adr/` com ADR-01 a ADR-11 em uma página cada.
- [x] Commit por item, em Conventional Commits.

**Pronto quando:** CI verde nos dois jobs; `npx expo start` abre o app no Expo Go; resultado dos dois spikes anotado na seção 14.

**Resultado (2026-12-24):** feito no ambiente em nuvem e copiado para a pasta do projeto. Verificado: `npm run check` (typecheck, lint, 23 testes), `npm run functions:check` (7 testes Deno), 38 testes pgTAP num Postgres 16 com as roles e o `auth.uid()` do Supabase, bundle Metro de Android e iOS. **Falta verificar no Mac:** abrir no simulador ou no Expo Go, `supabase start` com Docker e `npm run db:types` com o Supabase local (o arquivo atual foi gerado do Postgres de validação).

---

### 11.2 Etapa 4 em detalhe

**Entrega:** CRUD de chamados 100% local (SQLite), com a escrita da fila já gravada na mesma transação (I1) e o selo de pendente na lista (RF10). O envio, o retry, o conflito e o pull ficam na Etapa 5.

**Ajustes em relação à versão 2 do plano** (o que muda e por quê):

1. **O lado de escrita da fila entra agora.** `OutboxStore.enqueue` com coalescência vai para a Etapa 4, porque o `TicketService` precisa gravar chamado e operação juntos desde o início (I1) e o selo de pendente sai da fila (4.3). A Etapa 5 adiciona processador, transporte, retry, conflito e pull sem tocar no `TicketService`.
2. **Coalescência revista para o "Desfazer" não perder dados.** `update + delete` deixa de virar um `delete` só: o delete entra no fim da fila. Antes, desfazer a exclusão perderia a edição que tinha sido absorvida. `create + delete` continua eliminando as duas (nada vai ao servidor); ao desfazer, o serviço recria o `create` a partir da linha local.
3. **Janela de desfazer na própria fila.** O delete entra com `next_attempt_at = agora + 8 s`. "Desfazer" remove o delete enquanto ele ainda está `pending`, inclusive online. Se ele já saiu, o app avisa que não dá mais para desfazer.
4. **Adapter de testes com `node:sqlite`** (embutido no Node 22) em vez de `better-sqlite3`: mesmo SQLite real, sem dependência nativa nova.
5. **Banco local por módulo.** Cada módulo (`sync`, `tickets`) declara as próprias migrações e tabelas; o runner guarda os ids aplicados em `_migrations`. Um dono (`owner_user_id`) fica em `_meta`: se outro usuário entrar no mesmo aparelho, os dados locais do anterior são apagados antes de qualquer leitura (RN13 também no aparelho).
6. **Sem `OutboxStore` em memória.** Só existe a implementação SQLite; o teste de contrato duplicado sai. Os testes de integração rodam a fila e o repositório contra SQLite real.
7. **Invalidação por evento.** Um `ChangeBus` mínimo em `src/core`: o serviço emite `ticket` a cada escrita e as queries do TanStack Query são invalidadas. A Etapa 5 emite o mesmo evento ao aplicar acks e pulls.

**Peças:**

| Camada                   | Arquivos                                                                                                                                                                                                              |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `infra/sqlite`           | porta `SqlExecutor` (`run`, `all`, `first`, `exec`, `transaction`), leitura de linhas com checagem de tipo, adapter `expo-sqlite` (`withExclusiveTransactionAsync`), `createLocalDatabase` (migrações, dono, limpeza) |
| `sync`                   | `coalesce` (função pura), `OutboxStore` (enfileirar, cancelar delete pendente, estado por entidade, contagem), migração da `outbox`                                                                                   |
| `tickets/domain`         | operações puras: criar, editar (patch só com o que mudou), resolver, reabrir, excluir; schema do formulário de resolução (custo em reais → centavos)                                                                  |
| `tickets/application`    | `TicketService` (lista, detalhe, criar, editar, resolver, reabrir, excluir, desfazer), com `Result` para regra violada                                                                                                |
| `tickets/infrastructure` | repositório SQLite e migração da tabela local                                                                                                                                                                         |
| `tickets/presentation`   | lista com abas e contagens, formulário de criar e editar, detalhe com ações, diálogo de resolução, exclusão com desfazer                                                                                              |
| `bootstrap`              | abre o banco depois do login (`SignedInGate`), registra a limpeza no logout e a contagem real de pendências                                                                                                           |

**Pronto quando:** criar, editar, resolver, reabrir, excluir e desfazer funcionam sem rede, sobrevivem a fechar o app e mostram o selo de pendente; testes de integração com SQLite real cobrem I1, coalescência, desfazer e troca de usuário.

### 11.3 Etapa 5 em detalhe

**Entrega:** a fila envia de verdade (lotes, retry, conflito, sessão expirada), o pull traz as mudanças do servidor e a UI mostra o estado da sincronização, com "tentar de novo" e "descartar alteração" para falhas definitivas.

**Ajustes em relação à seção 4:**

1. **Uma op por entidade em cada lote.** O `base_version` da segunda op de um chamado só é conhecido depois do ack da primeira (rebase, 4.6). Mandar as duas juntas faria a segunda dar conflito sempre. O lote leva a op mais antiga de até 25 chamados diferentes; o bloqueio no servidor continua como defesa.
2. **`attempts` conta envios iniciados.** Sem conexão (pelo `ConnectivityMonitor`), nada sai e nada conta. Uma falha de rede no meio do envio conta como temporária: o servidor pode ter recebido, e isso também mantém a coalescência segura (só funde com `attempts = 0`).
3. **Pull por RPC `pull_tickets`** (`security invoker`, então a RLS vale), devolvendo `jsonb`. O cursor guarda o `updated_at` como o texto que veio do servidor: convertido em `Date`, perderia os microssegundos e repetiria ou pularia linhas.
4. **Mapeamento linha → `TicketRecord` no contrato compartilhado.** O app (pull e descarte) e a Edge Function usam o mesmo código.
5. **Visão local depois de ack ou conflito = registro do servidor + ops pendentes reaplicadas** (função pura `applyPatch` no domínio). Assim a tela nunca "volta no tempo" enquanto ainda há edição na fila.
6. **Conflito em exclusão:** servidor já excluiu → op sai em silêncio (era o que o usuário queria); chamado entrou em andamento → exclusão cancelada com aviso; outra mudança → reenvia com o `base_version` novo.
7. **`flushEntity` fica para a Etapa 6**, junto com o pedido que precisa dele.
8. **Estado da sync chega às telas pelo `TicketsProvider`.** A feature recebe uma porta (`status`, `syncNow`, `retry`, `discard`) e não importa o `bootstrap`.

**Limite conhecido:** `updated_at` vem do início da transação no servidor. Uma transação longa que confirme depois de outra mais nova poderia ficar atrás do cursor. Com escrita de um usuário por vez, o risco é baixo; a correção é um log de mudanças com sequência (próximo passo).

**Pronto quando:** testes do `RetryPolicy` (relógio e aleatório falsos), do resolvedor de conflitos (tabela) e do engine contra SQLite real e um transporte falso cobrindo I2 a I7: ack com rebase, `duplicate`, conflito, rejeição, 401, falha temporária com backoff, app morto com op `in_flight`, pull paginado com cursor na mesma transação e pull sem sobrescrever pendência.

### 11.4 Etapa 6 em detalhe

**Entrega:** do chamado aberto, o síndico vê os profissionais da mesma categoria (busca por nome), escolhe data e turno, confirma e recebe o resumo com protocolo. O pedido é uma simulação (RN09): nada de pagamento ou aviso a profissional real.

**Peças:**

| Camada                  | O quê                                                                                                                                                                  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Banco                   | `cancel_service` (RF17/RN14, desejável, mas fecha o ciclo: chamado em andamento não pode ser excluído, então precisa de uma saída) com pgTAP                           |
| `sync`                  | `flushEntity(entity, id)`: sobe agora as ops daquele chamado e diz se ele chegou ao servidor (`offline`, `failed`, `unavailable`, `unauthorized`)                      |
| `orders/domain`         | tipos, busca sem acento e sem diferenciar maiúsculas, datas disponíveis, schema do formulário                                                                          |
| `orders/application`    | porta `OrdersGateway` e `OrderService`: checa rede → `flushEntity` → `request_service` → pull para trazer "em andamento"                                               |
| `orders/infrastructure` | gateway Supabase (catálogo, RPCs, pedido ativo com o profissional) e tradução dos erros do Postgres                                                                    |
| `orders/presentation`   | lista de profissionais, confirmação do pedido, resumo com cancelar                                                                                                     |
| Rotas                   | `tickets/[id]/professionals`, `tickets/[id]/request`, `tickets/[id]/order`; a rota busca o chamado e passa um resumo para a tela, então `orders` não importa `tickets` |

**Decisões:**

1. **Data a partir de amanhã, em chips com os próximos 14 dias.** O banco compara com `current_date` em UTC; às 22h em São Paulo já é o dia seguinte em UTC e "hoje" seria recusado. Amanhã no fuso local nunca é passado em UTC. Os chips também evitam uma dependência de seletor de data.
2. **Catálogo e pedido só online**, com cache do TanStack Query para voltar à lista sem recarregar. Offline, a tela explica e o botão "Chamar profissional" fica desabilitado com o motivo (RN05).
3. **O resumo é buscado pelo chamado** (pedido ativo mais recente). Assim a mesma tela atende "depois de confirmar" e "Ver pedido" no detalhe (RF16).

**Pronto quando:** o teste de integração cria o chamado offline, reconecta, faz o pedido e vê o chamado local "em andamento" com o nome do profissional; telas com carregando, vazio, erro e offline.

### 11.5 Etapa 7 em detalhe (revisão visual e de texto)

**Por que antes do E2E:** os fluxos do Maestro localizam elementos por texto e rótulo; revisar a escrita depois quebraria os fluxos.

**Escrita (guia em `docs/escrita.md`):**

1. Fala com o síndico, em "você", com as palavras dele: "chamado", "enviado", "neste celular". Nada de "sincronização", "servidor", "op", "dados locais" na tela; esses termos ficam no código.
2. Botão é verbo + objeto ("Salvar chamado", "Chamar profissional"). Título de diálogo é a pergunta; o corpo diz só a consequência.
3. Uma ideia por frase, sem ponto e vírgula, sem "o app precisa...", sem explicar o óbvio. Erro diz o que aconteceu e o que fazer, em até duas frases curtas.
4. Mensagens de sucesso curtas e no passado ("Chamado criado"). Nada de exclamação, exceto o estado vazio principal.

**Visual (checklist da skill ui-ux-pro-max, prioridades 1 a 8):**

1. Contraste AA medido: o âmbar de "atenção" (3,6:1) e o verde em fundo cinza (4,2:1) reprovam e mudam de tom.
2. Tipografia: corpo em 16, legenda em 13, altura de linha 1,4 a 1,5.
3. Elevação: cartões com sombra leve em vez de borda; FAB com sombra média; tokens de sombra no tema.
4. Cartão do chamado: hierarquia título → local → selos, faixa lateral pela urgência (sempre com texto junto), toque com retorno visual.
5. Detalhe: dados agrupados em uma seção, ação principal destacada, ações destrutivas separadas e discretas.
6. Estados vazio/erro com ícone, uma frase e uma ação.
7. Login com identidade: nome, uma linha do que o app faz.
8. Alvos de toque de 44×44 ou mais, espaçamento de 8 entre alvos.

**Pronto quando:** cada tela revisada com captura antes e depois no emulador, textos passados pelo guia, contraste recalculado e testes atualizados para os textos novos.

## 12. Revisão crítica

### 12.1 Checklist ao fim de cada etapa

- Acoplamento: alguma tela importou lib ou infraestrutura? Alguma regra de negócio ficou na UI?
- Lógica: os cenários extremos da etapa têm teste? Há caminho que perde dado?
- Segurança: dados de outro usuário são alcançáveis? Algum segredo ou dado pessoal em log?
- Performance: consultas com índice? Listas virtualizadas? Re-renderizações desnecessárias?
- Erros: toda falha esperada vira `AppError` com mensagem e saída para o usuário?
- Testes: cobrem comportamento, não implementação? Algum é frágil ou redundante?
- Manutenção: um dev novo entenderia o módulo lendo só os tipos e os testes?

### 12.2 Revisão deste plano (versão 2)

1. **Escopo.** ~14h contra 6–8h estimadas pelo PDF. Mitigação: o excedente está concentrado na fila e nos testes, que são o que o PDF avalia em "Dados" e "Qualidade"; o README declara o tempo real e o que ficou só documentado.
2. **Paper no SDK 58 não verificado.** A 5.15.x teve correções para RN 0.85; o SDK 58 usa RN 0.88. Spike 1 da Etapa 1; a bridge limita o impacto de qualquer resultado.
3. **Contrato compartilhado entre Metro e Deno.** Spike 2 da Etapa 1, com plano B definido.
4. **Latência da Edge Function** (primeira chamada) no push. Aceitável: o push é assíncrono e em lote; a UI nunca espera por ele, exceto no `flushEntity` antes do pedido, que mostra loading.
5. **`OrderService` depende do SyncEngine** para o `flushEntity`. É uma dependência por porta (`SyncPort.flushEntity`), não pela implementação; aceitável e testável com fake.
6. **`security definer`** exige disciplina: `search_path` vazio, checagem de `auth.uid()` em toda função, `execute` só para `authenticated`, pgTAP cobrindo acesso cruzado.
7. **Adapter `better-sqlite3` nos testes** pode divergir do `expo-sqlite`. Mitigação: porta mínima e o E2E cobrindo a persistência real.
8. **Sem sync em segundo plano:** as ops só sobem com o app aberto. Declarado no README.
9. **Supabase Free pausa projetos parados por 7 dias:** checar o projeto `hml` na véspera da entrevista.

---

## 13. Decisões em aberto

1. **Tema visual:** alguma cor ou referência da marca, ou tokens neutros para começar? (padrão: tokens neutros com uma cor primária; troca é só em `src/ui/tokens`)
2. **Data limite exata** da entrega, para distribuir as etapas nos dias.

Decisões já tomadas foram para a seção 14.

## 14. Registro de decisões

| Data       | Decisão                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-23 | Versão 1: outbox com idempotência no servidor, Edge Functions em TS para escrita, Paper atrás de bridge, trunk-based com três ambientes (~23h).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-23 | Versão 2 (escopo calibrado, ~14h): uma Edge Function (`sync-push`); pedido via RPC atrás de `OrdersGateway`; conflito com 3 regras; "descartar" sem snapshot local; pgTAP no lugar de Jest contra o Supabase; 2 fluxos E2E; produção só configurada. Adicionados `flushEntity` antes do pedido e teste do conflito causado pelo pedido.                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-24 | Etapa 1. **Spike 1 (Paper 5.15.5 no SDK 58):** passou no nível JS (render em teste com Button, TextInput e Dialog; bundle Metro Android e iOS; versões nativas conferidas com `expo install --check`). Falta abrir num aparelho.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 2026-12-24 | Etapa 1. **Spike 2 (contrato compartilhado):** passou. O app importa `@contracts/sync.ts` (Metro e Jest) e a Edge Function importa o mesmo arquivo (Deno, import map no `deno.json` da function). Um resultado real de `apply_ticket_op` passou pelo mapper sem erro.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2026-12-24 | Etapa 1. A Edge Function passou a recusar as ops seguintes de uma entidade quando uma op dela não assenta (`blocked_by_previous`, retryable) e a responder 401 ao primeiro erro de JWT no lote. Reforça I5 no servidor.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-24 | Etapa 1. Ao reabrir um chamado, `apply_ticket_op` limpa custo e observação (RN10) no próprio banco.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-24 | Revisão da Etapa 1: (1) o TextInput do Paper não expõe o `label` como rótulo de acessibilidade; o `TextField` da bridge vai repassar `accessibilityLabel`. (2) `z.uuid()` exige UUID RFC; fixtures de teste do app usam v4. (3) Testing Library 14 tornou `render` e `fireEvent` assíncronos; testes de UI usam `await`. (4) O CI usava nomes antigos de containers no `supabase start --exclude`; corrigido. (5) A tela de spike sai na Etapa 2.                                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-24 | Etapa 2. 12 primitivos (Button, Text, TextField, Select, Chip, Card, Dialog, Skeleton, Fab, SegmentedControl, SearchField, Icon), o `FeedbackProvider` (snackbar) e 8 patterns (Screen, ScreenState, EmptyState, ErrorState, OfflineBanner, SyncStatusBadge, ConfirmDialog, FormTextField/FormSelectField). 50 testes de UI escritos contra a nossa API, nunca contra o Paper.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-24 | Pontos de contato com o Paper: os arquivos `*.paper.tsx`, `theme/paper-theme.ts` e o `PaperProvider` dentro de `ThemeProvider`. Trocar de lib = reescrever esses arquivos mantendo os `*.types.ts` e os testes.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-24 | Revisão da Etapa 2 (os testes de contrato acharam quatro lacunas de acessibilidade do Paper): (1) o `Button` ignora `accessibilityState.busy`, então "carregando" vai no rótulo; (2) o `Card` põe o rótulo no contêiner e não no elemento tocável, então o toque passou para um `Pressable` nosso; (3) o `SegmentedButtons` não aceita `testID`, então ganhou um contêiner; (4) alertas e o "carregando" precisam de `accessible` para virar um elemento único, e o `ErrorState` agrupa só o texto para o botão continuar focável.                                                                                                                                                                                                                                                                    |
| 2026-12-24 | Decisões de UI: `Select` abre um diálogo com rádios (acessível e previsível) em vez de menu suspenso; `Skeleton` é implementação própria, oculta para leitores de tela e parada com "reduzir movimento"; `FeedbackProvider` mostra uma mensagem por vez (a nova substitui a anterior).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2026-12-24 | Branch principal renomeada de `master` para `main`, como no plano e no CI.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2026-12-24 | Etapa 3. Sessão cifrada (chave AES-256 nova a cada gravação no Keychain/Keystore com `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`; conteúdo cifrado no `expo-sqlite/kv-store`), cliente Supabase tipado com `storageKey` fixa, `AuthGateway` + `AuthService` com limpezas de logout registráveis, `ConnectivityMonitor` (NetInfo), composition root (`src/bootstrap`) e rotas protegidas com `Stack.Protected`. 121 testes no app.                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-12-24 | **Achado da Etapa 3:** offline e com token vencido, o `supabase-js` tenta renovar por até 30 s e depois responde "sem sessão", embora a sessão continue salva. Sem tratamento, o síndico iria para o login na garagem, ou o app ficaria 30 s na splash. O gateway lê a sessão local primeiro, só pede renovação quando o token está a menos de 90 s de vencer, espera no máximo 4 s e, sem rede, segue com a sessão marcada como `stale`. Coberto por teste com o `supabase-js` real e um servidor falso.                                                                                                                                                                                                                                                                                             |
| 2026-12-24 | Logout: o `signOut` usa `scope: 'local'` (funciona sem rede) e cada limpeza local roda mesmo se outra falhar. A contagem de pendências ainda devolve 0; a fila da Etapa 5 passa a informar o número real.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-12-24 | Revisão da Etapa 3: (1) portas declaradas como propriedades de função (`readonly x: () => …`) em vez de métodos, o que tira os avisos de `unbound-method` e deixa a checagem de tipos mais estrita; (2) dicas de preenchimento automático no `TextField` para gerenciadores de senha; (3) sem `.env`, o app mostra uma tela de configuração incompleta em vez de quebrar; (4) script `npm run db:users` cria os usuários de teste só no Supabase local.                                                                                                                                                                                                                                                                                                                                               |
| 2026-12-24 | Etapa 4. Banco local por módulo (`_migrations`, dono em `_meta`), porta `SqlExecutor` com adapters `expo-sqlite` (transação exclusiva) e `node:sqlite` (testes), `OutboxStore` com coalescência, `TicketService` gravando chamado e operação na mesma transação, telas de lista (abas com contagem, selo de pendente, puxar para atualizar), criar, editar, detalhe, resolver (custo em reais) e excluir com desfazer. 224 testes; bundle Metro Android e iOS ok.                                                                                                                                                                                                                                                                                                                                     |
| 2026-12-24 | **Achado da Etapa 4:** fundir uma edição numa op que já foi tentada perderia dados. Se o servidor aplicou a op e a resposta se perdeu, o reenvio com o mesmo `op_id` responde `duplicate` com o resultado antigo, e a edição fundida some. A coalescência agora só funde com op `pending` e `attempts = 0`; coberto por teste.                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2026-12-24 | Revisão da Etapa 4: (1) o `TicketService` (aplicação) usa o tipo `SqlExecutor` da infra para abrir transações; aceito, porque é uma porta mínima e evita um `UnitOfWork` extra; (2) "otimista" aqui é local-first: a escrita no SQLite leva milissegundos e a tela já relê; não há estado otimista para reverter, só o selo de pendente até o ack (Etapa 5); (3) se outro usuário entrar sem o anterior ter saído (sessão perdida), as pendências do anterior são apagadas junto com os dados. Fica assim por segurança e vai documentado no README; (4) o SQLite local não é cifrado. A sessão é; os chamados ficam na sandbox do app. SQLCipher (`useSQLCipher` do `expo-sqlite`) fica como próximo passo; (5) o adapter `expo-sqlite` só é exercitado no aparelho e no E2E da Etapa 7.             |
| 2026-12-24 | Testes de tela usam o `TicketService` real sobre SQLite em memória, sem fakes: o teste vê o que o usuário veria. O Jest passou a usar o resolver oficial do Reanimated (`react-native-reanimated/jest/resolver`) para as animações da lista.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-12-24 | Etapa 5. `SyncEngine` (single-flight, lote com a op mais antiga de até 25 chamados, ack com rebase, retry com backoff e jitter, 401 com uma renovação, conflito pelo adapter, pull paginado com cursor na mesma transação), adapter de chamados com `applyPatch` e resolvedor de conflitos no domínio, transporte Supabase (Edge Function, RPC `pull_tickets`, busca para descarte), indicador de estado na lista, "tentar de novo" e "descartar" no detalhe, avisos de conflito. 288 testes no app, 47 no banco (pgTAP), 7 na Edge Function; bundle Android e iOS ok.                                                                                                                                                                                                                                |
| 2026-12-24 | **Achado da Etapa 5:** entre escolher as ops do lote e marcá-las como "em voo", uma edição podia ser fundida na op já lida; o envio levava o conteúdo antigo, o ack removia a op e a edição sumia. Escolher e marcar agora acontecem na mesma transação. O teste força a intercalação e falhava antes da correção.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2026-12-24 | Revisão da Etapa 5: (1) a fila para antes de apagar os dados no logout (`stop` + `idle`), e uma resposta que chega depois do `stop` não é aplicada; (2) testes do engine usam SQLite real e um servidor em memória com a mesma semântica do `apply_ticket_op` (versão, idempotência, transições), e as telas passaram a usar o engine real também; (3) `database.types.ts` recebeu a entrada de `pull_tickets` à mão, porque o Docker não roda na nuvem: rodar `npm run db:types` no Mac e conferir que o diff é vazio; (4) se a renovação da sessão falhar, a fila pausa sem descartar nada e as ops voltam a sair quando o mesmo usuário entrar de novo; (5) sincronização com o app fechado continua fora do escopo.                                                                               |
| 2026-12-24 | Etapa 6. `cancel_service` (pgTAP), `flushEntity` no engine, feature `orders` (domínio com busca sem acento e datas a partir de amanhã, `OrderService` com checagem de rede → flush do chamado → `request_service` → pull, gateway Supabase com tradução dos erros do Postgres), telas de profissionais, confirmação e resumo com cancelar, botão "Chamar profissional"/"Ver pedido" no detalhe. 327 testes no app, 55 no banco; bundle Android e iOS ok. O teste de integração cria o chamado offline, reconecta, faz o pedido e vê o chamado local "em andamento" com o nome do profissional.                                                                                                                                                                                                        |
| 2026-12-24 | Revisão da Etapa 6: (1) `orders` e `tickets` não se importam; a rota compõe as duas com `TicketLoader`, e agora uma regra de lint garante isso; (2) a mensagem crua do banco nunca chega à tela: só códigos conhecidos viram texto, o resto vira "não foi possível falar com o servidor"; (3) se a resposta do pedido se perder, um novo toque recebe "chamado não está mais aberto" e o pull mostra "Ver pedido"; o índice único impede pedido duplicado; (4) histórico de pedidos cancelados ficou fora (só o pedido ativo aparece); (5) `database.types.ts` ganhou `cancel_service` à mão, junto com `pull_tickets`: conferir com `npm run db:types` no Mac.                                                                                                                                       |
| 2026-12-28 | Etapa 7. Textos reescritos no guia `docs/escrita.md` e sem explicações sobre offline ou envio na interface. Lista com título grande, conta no avatar, abas com contagem em selo, barra fina sob o cabeçalho enquanto a fila trabalha e ícone de alerta só quando algo pede atenção (sem internet, erro, sessão expirada). Cartões com ícone da categoria na cor da urgência e estado de envio só como ícone. Detalhe com o próximo passo no topo, editar ao lado do título e excluir por último. Campo de seleção igual aos de texto, diálogos com superfície neutra e acima do teclado, "Próximo" entre campos e rolagem até o campo focado. Avisos de sucesso só quando o resultado não aparece na tela. Cache do TanStack Query atualizado na hora a cada escrita. 345 testes no app, 61 no banco. |
