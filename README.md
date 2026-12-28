# Prédio em Dia

App para síndicos de prédios pequenos registrarem os problemas de manutenção do prédio e chamarem um profissional pelo Gisul. Funciona sem internet: o chamado é salvo no celular e enviado quando a conexão volta.

Feito em React Native + TypeScript (Expo SDK 58) para o desafio técnico de Mobile Engineer do Gisul.

- [Como testar](#como-testar)
- [Usar outro backend (opcional)](#usar-outro-backend-opcional)
- [1. O problema e para quem é](#1-o-problema-e-para-quem-é)
- [2. Principais decisões e o que ficou de fora](#2-principais-decisões-e-o-que-ficou-de-fora)
- [3. Modelo de dados](#3-modelo-de-dados)
- [4. Cuidados de segurança](#4-cuidados-de-segurança)
- [5. Como eu mediria o sucesso](#5-como-eu-mediria-o-sucesso)
- [Requisitos do desafio](#requisitos-do-desafio)
- [Arquitetura](#arquitetura)
- [Testes](#testes)

## Como testar

Existe um backend de demonstração pronto no Supabase Cloud. Não é preciso criar conta nem configurar o Supabase: o arquivo `.env` e a conta de acesso vão no e-mail da entrega.

**Pelo APK (Android)**

1. Instale o APK pelo link do build EAS enviado no e-mail.
2. Entre com a conta de demonstração. O APK já vem apontado para o backend de demonstração.

**Pelo código (iOS ou Android)**

Precisa de Node 22.13+ e Xcode (simulador iOS) ou Android Studio (emulador). O app usa módulos nativos (SQLite, Secure Store, rede) e roda num development build, compilado na primeira vez:

```bash
npm install
# coloque na raiz do projeto o .env recebido por e-mail
npx expo run:ios        # ou npx expo run:android
```

**Roteiro sugerido**

- Crie um chamado, edite e marque como resolvido.
- Ative o modo avião, crie outro chamado e edite. Tudo funciona e o cartão fica marcado como pendente.
- Desative o modo avião e puxe a lista para baixo: a marca some e os dados chegam ao servidor.
- Abra um chamado aberto, toque em **Chamar profissional**, escolha alguém, uma data e confirme. O chamado passa para "Em andamento" com o protocolo do pedido.
- Cancele o pedido e veja o chamado voltar para "Aberto".

O pedido ao Gisul é simulado: nenhum profissional é avisado e nada é cobrado.

## Usar outro backend (opcional)

Só é preciso para rodar o próprio Supabase. Com Docker, tudo fica local:

```bash
npx supabase start                # Postgres, Auth e API em containers
npx supabase db reset             # migrações e dados do catálogo
npx supabase status               # troque URL e publishable key no .env por estas
npm run db:users                  # cria sindica@predio.dev e sindico2@predio.dev (senha predio-dev-123)
```

Num projeto próprio do Supabase Cloud: `npx supabase link --project-ref <ref>`, `npx supabase db push --remote --include-seed` e `npx supabase functions deploy sync-push --project-ref <ref>`. Depois troque URL e publishable key no `.env` e crie um usuário em **Authentication → Users**.

### Gerar o APK

```bash
npx eas-cli build --platform android --profile preview
```

O perfil `preview` gera um APK de distribuição interna ("Prédio em Dia (hml)"). A URL e a publishable key vêm das variáveis do ambiente `preview` no EAS (`npx eas-cli env:create`).

### Comandos

| Comando                   | O que faz                                                     |
| ------------------------- | ------------------------------------------------------------- |
| `npm run check`           | Typecheck, lint, código sem uso e testes do app               |
| `npm run lint:unused`     | Arquivos, exports e pacotes sem uso (knip)                    |
| `npm run format:check`    | Formatação (Prettier)                                         |
| `npm test`                | Testes do app (Jest)                                          |
| `npm run test:ci`         | Testes do app com a cobertura mínima exigida no CI            |
| `npm run db:test`         | Testes do banco com pgTAP (precisa do Supabase local)         |
| `npm run functions:check` | Typecheck, lint e testes da Edge Function (precisa do Deno 2) |
| `npm run db:types`        | Regenera os tipos do banco a partir do Supabase local         |

## 1. O problema e para quem é

**Para quem:** síndico de prédio pequeno, de 8 a 40 unidades, muitas vezes morador e sem administradora. Ele cuida da manutenção no tempo livre, pelo celular.

**O problema:** os consertos ficam espalhados entre conversas no WhatsApp, papel e memória. O síndico esquece o que está pendente, não sabe quanto gastou e perde tempo procurando alguém de confiança para cada serviço. O problema costuma aparecer em lugares com sinal ruim: garagem no subsolo, casa de máquinas, caixa d'água.

**O que o app resolve:**

- Uma lista única de chamados com local, categoria e urgência, ordenada pelo que é mais urgente.
- Registro no ato, mesmo sem sinal. O app nunca bloqueia o síndico por falta de internet.
- Histórico do que foi resolvido, com data e custo.
- Um caminho curto do problema ao profissional: o próprio chamado vira um pedido no Gisul, com a categoria e o local já preenchidos.

**Por que interessa ao Gisul:** o chamado já chega descrito, categorizado e com urgência. É exatamente a etapa "descreva o problema" do Gisul, feita por um cliente que gera demanda recorrente (um prédio tem consertos todo mês).

## 2. Principais decisões e o que ficou de fora

### Decisões

| Decisão                                                               | Por quê                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Offline primeiro, com SQLite local como fonte da tela**             | O síndico usa o app onde não há sinal. Toda escrita vai para o SQLite na hora e a tela lê do SQLite, então nada espera a rede.                                                                                                                                                                                                                                                                                 |
| **Fila de operações própria (outbox) em vez de uma lib de sync**      | Cada escrita vira uma operação com `op_id` único, gravada na mesma transação que o chamado. A fila junta edições seguidas do mesmo chamado, reenvia com espera crescente (até 8 tentativas), trata sessão expirada sem perder nada e resolve conflitos com regras explícitas. Libs prontas (WatermelonDB, PowerSync) trariam um modelo de dados e um serviço a mais para um app com uma entidade sincronizada. |
| **Idempotência e versão no servidor**                                 | O servidor guarda o `op_id` de cada operação aplicada, então reenviar o mesmo lote não duplica nada. Cada chamado tem `version`: uma edição feita sobre uma versão antiga vira conflito em vez de sobrescrever em silêncio.                                                                                                                                                                                    |
| **Regras de negócio no Postgres**                                     | Transições de status, limites de campos e o "um pedido ativo por chamado" ficam em funções SQL e constraints. O app valida para dar uma boa experiência, mas quem decide é o banco.                                                                                                                                                                                                                            |
| **Supabase**                                                          | Auth, Postgres com RLS e Edge Functions num serviço só, com plano grátis e CLI para migrações. Evita escrever e hospedar uma API do zero para um MVP.                                                                                                                                                                                                                                                          |
| **Uma Edge Function (`sync-push`) para as escritas da fila**          | Recebe o lote, valida com os mesmos contratos zod que o app usa e chama a função SQL. O pedido ao Gisul usa RPC direto, porque é uma chamada só e online.                                                                                                                                                                                                                                                      |
| **Features enxutas: model, data, hooks, components e screens**        | Toda feature tem as mesmas poucas pastas, com um arquivo por assunto. Regras puras (`model`) ficam testáveis sem React nem banco. Os hooks pegam os serviços do usuário logado num contexto só (`useUserSession`). O ESLint barra `model` importando React ou banco, chamados importando pedidos e o Paper fora de `src/components`.                                                                           |
| **React Native Paper atrás de uma camada própria (`src/components`)** | As telas usam `Button`, `TextField`, `Card` etc. do app. Trocar o Paper pelo design system do Gisul mexe em uma pasta, não nas telas.                                                                                                                                                                                                                                                                          |
| **TanStack Query para leitura e escrita**                             | Leituras por `useQuery` e escritas por `useMutation` (carregando, erro e aviso saem do hook, não de `useState` em cada tela). Cada escrita põe o resultado no cache na hora (atualização otimista) e a releitura do SQLite confirma. `onlineManager` e `focusManager` ligados à rede e ao `AppState`: o catálogo e o pedido se atualizam ao reconectar e ao voltar para o app.                                 |
| **Sem Zustand e sem mutações offline do TanStack**                    | O estado global já tem dono: dados no TanStack Query, formulários no react-hook-form, fila e conexão em `useSyncExternalStore`, sessão num contexto. As mutações pausadas do TanStack seriam uma segunda fila, sem idempotência, ordem por chamado nem resolução de conflito; a fila própria já faz isso.                                                                                                      |
| **TypeScript estrito e zod nas fronteiras**                           | `strict-type-checked` no lint, tipos com marca para IDs e validação em runtime de tudo que vem da rede ou do banco.                                                                                                                                                                                                                                                                                            |

O detalhe de cada decisão está nos ADRs em [`docs/adr`](docs/adr/README.md).

### O que ficou de fora

- **Pagamento e logística reais do Gisul.** O pedido é simulado: gera protocolo, guarda o preço de referência e muda o status do chamado.
- **Chamar profissional sem internet.** O catálogo e a disponibilidade dependem do servidor. O botão fica desabilitado offline.
- **Sincronização com o app fechado.** A fila roda com o app aberto: ao abrir, ao voltar para o app, ao voltar a conexão, ao puxar a lista e após cada escrita.
- **Fotos no chamado.** Seria o próximo passo mais útil para o profissional, mas exige upload em segundo plano e armazenamento.
- **Vários prédios e vários síndicos por prédio.** Hoje cada conta vê só os próprios chamados.
- **Cadastro e recuperação de senha no app.** As contas são criadas no painel do Supabase.
- **Testes E2E (Maestro).** Os fluxos estão cobertos por testes de integração com SQLite real e servidor falso. O Maestro ficou como próximo passo.

## 3. Modelo de dados

### No servidor (Postgres)

```text
auth.users ──< tickets ──< service_orders >── professionals
```

**`tickets`**: o chamado.

| Campo                                                     | Tipo        | Observação                                                        |
| --------------------------------------------------------- | ----------- | ----------------------------------------------------------------- |
| `id`                                                      | uuid        | Gerado no app, para o chamado existir antes de chegar ao servidor |
| `user_id`                                                 | uuid        | Dono. Toda leitura e escrita é filtrada por ele                   |
| `title`                                                   | text        | 3 a 80 caracteres                                                 |
| `description`                                             | text        | Opcional, até 500                                                 |
| `location`                                                | text        | 1 a 60 ("Garagem, vaga 12")                                       |
| `category`                                                | text        | `electrical`, `plumbing`, `gates`, `painting`, `cleaning`         |
| `urgency`                                                 | text        | `low`, `medium`, `high`                                           |
| `status`                                                  | text        | `open`, `in_progress`, `resolved`                                 |
| `assigned_professional_name`                              | text        | Preenchido pelo pedido                                            |
| `resolved_at`, `resolution_cost_cents`, `resolution_note` |             | Resolução. Limpos ao reabrir                                      |
| `version`                                                 | int         | Sobe a cada alteração. Base do controle de conflito               |
| `created_at`, `updated_at`                                | timestamptz | `updated_at` é o cursor do pull                                   |
| `deleted_at`                                              | timestamptz | Exclusão lógica, para outros aparelhos ficarem sabendo            |

Transições de status permitidas: `open → resolved`, `in_progress → resolved` e `resolved → open`. Só o pedido ao Gisul leva de `open` para `in_progress`, e cancelar o pedido volta para `open`. Um chamado em andamento não pode ser excluído.

**`professionals`**: catálogo simulado (nome, categoria, nota, número de avaliações, região, preço a partir de, bio). Somente leitura para o app.

**`service_orders`**: o pedido. Guarda chamado, profissional, data e turno preferidos, observação, o preço de referência copiado no momento do pedido e um protocolo legível (`PD-XXXXXXXX`). Um índice único garante no máximo um pedido ativo por chamado.

**`sync_processed_ops`**: registro de cada `op_id` já aplicado e do seu resultado. É o que torna o reenvio seguro.

### No celular (SQLite)

- **`tickets`**: espelho do servidor, sem `user_id` (o banco local é de um usuário só) e com `server_version` no lugar de `version`: a versão do servidor que a linha reflete, nula enquanto o chamado nunca sincronizou.
- **`outbox`**: a fila. Cada linha tem `op_id`, chamado, tipo (`create`, `update`, `delete`), payload com só os campos alterados, `base_version`, status (`pending`, `in_flight`, `failed`), tentativas e horário da próxima tentativa.
- **`sync_state`**: o cursor do último pull (`updated_at` + `id`).

### Como os dados sincronizam

1. Uma escrita grava o chamado e a operação na fila na mesma transação.
2. A fila envia um lote para a Edge Function. Cada operação é aplicada pela função SQL `apply_ticket_op`, que confere a versão e o `op_id`.
3. Se a versão não bate (outro aparelho mudou o chamado), o app recebe o estado do servidor e resolve: exclusão no servidor vence, o servidor manda no status "em andamento", e os campos que o síndico editou são reenviados por cima da versão nova.
4. Depois do envio, o app busca o que mudou no servidor desde o último cursor e reaplica por cima o que ainda está na fila.

## 4. Cuidados de segurança

**Sessão**

- O login é do Supabase Auth (e-mail e senha). O token de acesso dura pouco e é renovado sozinho.
- A sessão é cifrada com AES-256-GCM (nativo, via `expo-crypto`) antes de ir para o armazenamento do app. A chave fica no Keychain (iOS) ou Keystore (Android) via `expo-secure-store`, sem backup e sem migração para outro aparelho. Uma chave nova é gerada a cada gravação.
- Ao sair, o app para a fila, apaga a sessão, o banco local e o cache. Se houver alterações não enviadas, avisa antes.
- O banco local (SQLite) não é cifrado: os chamados ficam na área privada do app, que outros apps não leem. Cifrar com SQLCipher é o próximo passo se os chamados passarem a ter dados sensíveis.

**Dados**

- RLS em todas as tabelas: cada usuário só enxerga os próprios chamados e pedidos.
- O app não escreve direto nas tabelas. Os privilégios de `insert`, `update` e `delete` foram revogados, e toda escrita passa por funções SQL `security definer` com `search_path` fixo, que conferem o dono e as regras.
- A Edge Function não usa a _secret key_. Ela recusa chamadas sem token, valida o lote com zod e chama o banco com o JWT do próprio usuário, então RLS e `auth.uid()` continuam valendo.
- Limites de tamanho e valores permitidos existem no app (zod) e no banco (constraints).

**Segredos**

- O app só conhece a URL e a _publishable key_ do Supabase. Elas são públicas por definição (vão dentro de qualquer build) e só alcançam o que as regras de RLS permitem. Mesmo assim ficam fora do repositório: o `.env` vai à parte e os builds leem as variáveis dos ambientes do EAS.
- No backend de demonstração o cadastro público está desligado: só entra quem tem uma conta criada no painel. A conta de demonstração vai por e-mail, fora do repositório.
- A _secret key_ nunca vai para o app, para o `.env` nem para a Edge Function. Fica só no painel do Supabase e no script de usuários locais.
- `.env` fica fora do git. O `.env.example` só tem os nomes das variáveis.
- O script que cria usuários de teste se recusa a rodar fora do Supabase local.

## 5. Como eu mediria o sucesso

- **Principal:** chamados resolvidos por prédio ativo por mês.
- **Retenção:** prédios com chamado novo em cada um dos últimos 3 meses.
- **Para o Gisul:** percentual de chamados que viram pedido e pedidos por prédio por trimestre.
- **Saúde técnica:** operações enviadas na primeira tentativa, falhas definitivas da fila e taxa de crash.

## Requisitos do desafio

| Requisito                                       | Onde está                                                                                                    |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Login com sessão guardada de forma segura       | Supabase Auth + sessão cifrada com chave no Keychain/Keystore (`src/features/auth`)                          |
| Cadastro no backend com criar, editar e excluir | Chamados (`src/features/tickets`), sincronizados com o Postgres. A exclusão tem "Desfazer"                   |
| Pelo menos um fluxo offline                     | Criar, editar, resolver, reabrir e excluir funcionam sem internet (`src/lib/offline`)                        |
| Estados de carregando, vazio e erro             | `ScreenState` em todas as telas que carregam dados, com skeleton, vazio com ação e erro com "Tentar de novo" |
| Testes nas partes críticas                      | Fila, regras de negócio, conflitos, sessão cifrada, fluxos de tela e banco (ver [Testes](#testes))           |
| iOS e Android                                   | Expo SDK 58 com development build nas duas plataformas. APK pelo EAS (perfil `preview`)                      |

## Arquitetura

```text
src/
  app/                    rotas (Expo Router): leem o id da URL, montam a tela e navegam
  components/             design system, a única pasta que usa o Paper
    primitives/           Button.tsx, TextField.tsx, Select.tsx, Card.tsx...
    patterns/             Screen.tsx, ScreenState.tsx, EmptyState.tsx, ConfirmDialog.tsx...
    feedback/             FeedbackProvider.tsx (avisos rápidos na tela)
    theme/                tokens, cores claro/escuro e ThemeProvider.tsx
    index.ts              tudo o que as features usam
  features/
    tickets/              chamados
      model/              ticket.ts (tipos e regras) e schema.ts (formulários). Puro: sem React, banco ou rede
      data/               service.ts     casos de uso: grava no SQLite e enfileira na mesma transação
                          repository.ts  a tabela de chamados no SQLite
                          sync.ts        como os chamados entram na fila, voltam do servidor e resolvem conflito
                          api.ts         envio e pull da fila no Supabase
      hooks/              queries.ts (leituras) e mutations.ts (escritas), pelo TanStack Query
      components/         TicketCard.tsx, TicketForm.tsx, SyncIndicator.tsx...
      screens/            TicketListScreen.tsx, TicketDetailScreen.tsx, NewTicketScreen.tsx, EditTicketScreen.tsx
      labels.ts           rótulos de enums
      messages.ts         mensagens de erro e de aviso
      index.ts            o que a feature expõe
    orders/               catálogo e pedido ao Gisul (mesmo formato: data/ tem api.ts e service.ts)
    auth/                 login, sessão cifrada e logout (data/, hooks/AuthProvider.tsx, botão de sair e tela de login)
  lib/                    infraestrutura sem tela
    offline/              fila de sincronização: outbox, envio, retry, conflitos e pull
    database.ts           SQLite: contrato, migrações por módulo, dono do banco e leitura de linhas
    expo-sqlite.ts        o SQLite do aparelho
    supabase.ts           cliente Supabase e configuração (.env)
    network.ts            internet (expo-network) ligada ao TanStack Query, e useIsOnline
    change-bus.ts         aviso de que o banco local mudou
    logger.ts
  utils/                  funções puras: datas, dinheiro, Result, JSON, IDs com marca, iniciais e timeout
  setup/                  montagem do app
    app-services.ts       o que vive o app inteiro: Supabase, banco local, fila e login
    user-session.ts       o que vive enquanto um usuário está logado: chamados, pedidos e fila
    session-context.ts    useUserSession(): os serviços do usuário para os hooks
    SignedInGate.tsx      abre a sessão do usuário, liga a fila e mostra os avisos de conflito
    AppProviders.tsx      providers do app e a tela de erro inesperado
    query-client.ts       padrões do TanStack Query
tests/                    testes por área (auth, tickets, orders, offline, lib, contracts, utils), fakes e utilitários
supabase/
  migrations/             tabelas, RLS, funções SQL e permissões
  functions/              Edge Function sync-push e contratos zod compartilhados com o app
  tests/                  testes pgTAP do banco
docs/adr/                 registro das decisões de arquitetura
```

**Regras de organização**

- Um arquivo por componente, com props e tipos no mesmo arquivo.
- `index.ts` só na fronteira: `components`, cada feature e `lib/offline`. Dentro de uma feature, um arquivo importa o outro direto.
- As telas leem e escrevem pelos hooks da feature (TanStack Query). Os hooks pegam os serviços do usuário com `useUserSession()`. Não há provider por feature.
- As telas recebem ids e callbacks de navegação e não conhecem o Expo Router: quem navega são as rotas.

**Quem importa quem** (o ESLint barra o resto)

- `app` usa features, `components` e `setup`. As features usam `components`, `lib`, `utils` e, do `setup`, só o `useUserSession`.
- `orders` usa `tickets` só pelo index. `tickets` nunca importa `orders`.
- `lib` e `components` não importam features; `components` não importa `lib`; `utils` não importa nada do app.
- `model/` é puro: sem React, Expo, Supabase, banco nem componentes. Só `src/components` importa o Paper.

**Como adicionar uma feature**

1. Crie `src/features/<nome>/` com as pastas de que precisar (`model`, `data`, `hooks`, `components`, `screens`) e um `index.ts` que exporta as telas e o que o `setup` monta.
2. Monte o serviço em `createUserSession` (`src/setup/user-session.ts`) e adicione-o à `UserSession`. Os hooks leem com `useUserSession()`.
3. Crie a rota em `src/app/(app)/`: ela lê os params e passa ids e callbacks para a tela. O título vai no `Stack` de `src/app/(app)/_layout.tsx`.
4. Se a feature depender de outra, adicione a zona no `eslint.config.js`, no mesmo formato de `orders` → `tickets`.

**Como adicionar uma entidade sincronizada**

1. Tabela local: um `LocalModule` (tabelas e migrações) em `data/repository.ts`, registrado em `createLocalDatabase` (`app-services.ts`) e em `LOCAL_MODULES` (`tests/support/tickets.ts`).
2. Regras da fila: o nome da entidade e os campos do `create` em `data/sync.ts`, registrados em `rules` do `createOutboxStore` (`app-services.ts` e `tests/support/tickets.ts`).
3. Adapter: como gravar o estado do servidor e resolver conflito, em `data/sync.ts`, incluído em `adapters` do `createSyncEngine` (`user-session.ts`).
4. Transporte e servidor: o transporte de hoje (`tickets/data/api.ts`) só conhece chamados. Uma segunda entidade precisa de um transporte que escolha pela `entity`, de um contrato zod e de uma função SQL no Supabase.
5. Tela: invalide as chaves da entidade no `UserSessionProvider` (`SignedInGate.tsx`) quando o `ChangeBus` avisar.

**Ambientes:** `development`, `preview` (homologação) e `production`, cada um com nome, bundle id e variáveis próprios (`app.config.ts` e `eas.json`).

**CI:** a cada pull request e push na `main`, o GitHub Actions roda typecheck, lint, código sem uso (knip), formatação e testes do app com cobertura mínima; checa e testa a Edge Function; sobe o Supabase, aplica as migrações, roda o pgTAP e confere se os tipos gerados batem com os do repositório.

**Versionamento:** SemVer na versão do app, Conventional Commits e branch principal protegida pelo CI.

## Testes

Os testes ficam em `tests/`, separados do código, e cobrem o que pode quebrar sem ninguém ver: a fila offline, as regras, os conflitos, os mapeamentos do Supabase, a sessão e os fluxos principais de tela. Componentes isolados, providers e helpers pequenos não têm teste próprio: as telas os exercitam com a sessão real.

| Camada        | Ferramenta                                          | O que cobre                                                                                                                               |
| ------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Regras        | Jest                                                | Transições de status, validação dos formulários, ordenação, conflitos, busca de profissionais, datas                                      |
| Fila offline  | Jest + SQLite real (`node:sqlite`) + servidor falso | Agrupamento de edições, retry, idempotência, conflito, sessão expirada, corrida entre envio e nova edição, pull com cursor                |
| Sessão        | Jest                                                | Cifragem, chave nova a cada gravação, limpeza no logout                                                                                   |
| Telas         | Jest + Testing Library                              | Fluxos principais (lista, criar, editar, resolver, excluir e desfazer, login, sair, pedido e cancelamento) com a sessão real sobre SQLite |
| Banco         | pgTAP                                               | RLS, permissões, transições, idempotência, pedido e cancelamento                                                                          |
| Edge Function | Deno test                                           | Token ausente ou expirado, lote inválido, ordem das operações, conflito e rejeição definitiva                                             |

```bash
npm test             # app
npm run db:test      # banco (Supabase local)
npm run functions:check
```
