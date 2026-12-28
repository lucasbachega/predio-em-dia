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

Precisa de Node 22.13+ e Xcode (simulador iOS) ou Android Studio (emulador). O app usa módulos nativos (SQLite, Secure Store), então roda num development build, não no Expo Go.

```bash
npm install
# coloque na raiz do projeto o .env recebido por e-mail
npm run ios             # ou npm run android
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
| `npm test`                | Testes do app (Jest)                                          |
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

| Decisão                                                                              | Por quê                                                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Offline primeiro, com SQLite local como fonte da tela**                            | O síndico usa o app onde não há sinal. Toda escrita vai para o SQLite na hora e a tela lê do SQLite, então nada espera a rede.                                                                                                                                                                                                                                                                                 |
| **Fila de operações própria (outbox) em vez de uma lib de sync**                     | Cada escrita vira uma operação com `op_id` único, gravada na mesma transação que o chamado. A fila junta edições seguidas do mesmo chamado, reenvia com espera crescente (até 8 tentativas), trata sessão expirada sem perder nada e resolve conflitos com regras explícitas. Libs prontas (WatermelonDB, PowerSync) trariam um modelo de dados e um serviço a mais para um app com uma entidade sincronizada. |
| **Idempotência e versão no servidor**                                                | O servidor guarda o `op_id` de cada operação aplicada, então reenviar o mesmo lote não duplica nada. Cada chamado tem `version`: uma edição feita sobre uma versão antiga vira conflito em vez de sobrescrever em silêncio.                                                                                                                                                                                    |
| **Regras de negócio no Postgres**                                                    | Transições de status, limites de campos e o "um pedido ativo por chamado" ficam em funções SQL e constraints. O app valida para dar uma boa experiência, mas quem decide é o banco.                                                                                                                                                                                                                            |
| **Supabase**                                                                         | Auth, Postgres com RLS e Edge Functions num serviço só, com plano grátis e CLI para migrações. Evita escrever e hospedar uma API do zero para um MVP.                                                                                                                                                                                                                                                          |
| **Uma Edge Function (`sync-push`) para as escritas da fila**                         | Recebe o lote, valida com os mesmos contratos zod que o app usa e chama a função SQL. O pedido ao Gisul usa RPC direto, porque é uma chamada só e online.                                                                                                                                                                                                                                                      |
| **Features com pastas por papel: screens, components, hooks, model, services, data** | Regras puras (`model`) ficam testáveis sem React nem banco. Portas só nas fronteiras de I/O. O ESLint barra feature importando outra feature, `model` importando React ou banco, e o Paper fora de `src/components`.                                                                                                                                                                                           |
| **React Native Paper atrás de uma camada própria (`src/components`)**                | As telas usam `Button`, `TextField`, `Card` etc. do app. Trocar o Paper pelo design system do Gisul mexe em uma pasta, não nas telas.                                                                                                                                                                                                                                                                          |
| **TanStack Query para leitura e escrita**                                            | Leituras por `useQuery` e escritas por `useMutation` (carregando, erro e aviso saem do hook, não de `useState` em cada tela). Cada escrita põe o resultado no cache na hora (atualização otimista) e a releitura do SQLite confirma. `onlineManager` e `focusManager` ligados à rede e ao `AppState`: o catálogo e o pedido se atualizam ao reconectar e ao voltar para o app.                                 |
| **Sem Zustand e sem mutações offline do TanStack**                                   | O estado global já tem dono: dados no TanStack Query, formulários no react-hook-form, fila e conexão em `useSyncExternalStore`, sessão num contexto. As mutações pausadas do TanStack seriam uma segunda fila, sem idempotência, ordem por chamado nem resolução de conflito; a fila própria já faz isso.                                                                                                      |
| **TypeScript estrito e zod nas fronteiras**                                          | `strict-type-checked` no lint, tipos com marca para IDs e validação em runtime de tudo que vem da rede ou do banco.                                                                                                                                                                                                                                                                                            |

O detalhe de cada decisão está nos ADRs em [`docs/adr`](docs/adr/README.md).

### O que ficou de fora

- **Pagamento e logística reais do Gisul.** O pedido é simulado: gera protocolo, guarda o preço de referência e muda o status do chamado.
- **Chamar profissional sem internet.** O catálogo e a disponibilidade dependem do servidor. O botão fica desabilitado offline.
- **Sincronização com o app fechado.** A fila roda com o app aberto: ao abrir, ao voltar a conexão, ao puxar a lista e após cada escrita.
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

- **`tickets`**: espelho do servidor com os mesmos campos, mais `server_version` (a versão que a linha reflete).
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

| Requisito                                       | Onde está                                                                                              |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Login com sessão guardada de forma segura       | Supabase Auth + sessão cifrada com chave no Keychain/Keystore (`src/features/auth`)                    |
| Cadastro no backend com criar, editar e excluir | Chamados (`src/features/tickets`), sincronizados com o Postgres. A exclusão tem "Desfazer"             |
| Pelo menos um fluxo offline                     | Criar, editar, resolver, reabrir e excluir funcionam sem internet (`src/modules/offline`)              |
| Estados de carregando, vazio e erro             | `ScreenState` em todas as telas, com skeleton, vazio com ação e erro com "Tentar de novo"              |
| Testes nas partes críticas                      | Fila, regras de negócio, conflitos, sessão cifrada, telas, componentes e banco (ver [Testes](#testes)) |
| iOS e Android                                   | Expo SDK 58 com development build nas duas plataformas. APK pelo EAS (perfil `preview`)                |

## Arquitetura

```text
src/
  app/                    rotas (Expo Router): só montam a tela e a navegação
  components/             design system, usado por todas as features
    primitives/           Button/, TextField/, Select/, Card/... (única pasta que usa o Paper)
    patterns/             Screen/, ScreenState/, EmptyState/, ConfirmDialog/, Section/...
    feedback/             FeedbackProvider/ (avisos rápidos na tela)
    theme/                tokens, cores claro/escuro e ThemeProvider/
  features/
    tickets/              chamados
      screens/            TicketListScreen/, TicketDetailScreen/, NewTicketScreen/, EditTicketScreen/
      components/         TicketCard/, TicketForm/, ResolveTicketDialog/, SyncIndicator/, TicketLoader/
      hooks/              TicketsProvider/ (injeta o serviço), queries.ts (leituras), mutations.ts (escritas), keys.ts
      model/              tipos, regras e validação. Puro: sem React, banco ou rede
      services/           ticket-service.ts   casos de uso (criar, editar, resolver, excluir, desfazer)
                          ticket-store.ts     grava no banco e enfileira na mesma transação
                          queue-operations.ts como cada mudança vira operação na fila
                          ticket-sync.ts      controles da fila para as telas; ports.ts, index.ts
      data/               implementação das portas: SQLite e adapter da fila
      labels.ts           rótulos da interface
      messages.ts         mensagens de erro
      index.ts            o que a feature expõe para as rotas e o setup
    auth/                 login, sessão cifrada, logout (mesmo formato)
    orders/               catálogo e pedido ao Gisul (mesmo formato)
  modules/                peças de infraestrutura sem tela
    offline/              fila de sincronização: outbox, envio, retry, conflitos, pull
    database/             SQLite: conexão, migrações por módulo, leitura de linhas
    api/                  cliente Supabase, tipos do banco e transporte da fila
    connectivity/         NetInfo ligado ao onlineManager do TanStack e useIsOnline
    core/                 configuração, erros do app, logger e o aviso de mudança no banco local
  utils/                  funções puras: datas, dinheiro, Result, JSON, iniciais, timeout
  setup/                  AppProviders/, RootNavigator/, SignedInGate/, AppErrorBoundary/ e criação dos serviços
tests/                    fakes, fábricas e utilitários de teste (importados por @tests/*)
supabase/
  migrations/             tabelas, RLS, funções SQL e permissões
  functions/              Edge Function sync-push e contratos zod compartilhados com o app
  tests/                  testes pgTAP do banco
docs/adr/                 registro das decisões de arquitetura
```

Todo componente, tela ou provider tem uma pasta com o mesmo nome:

```text
TicketCard/
  TicketCard.tsx
  TicketCard.test.tsx
  index.ts                export * from './TicketCard'
```

Arquivos sem tela (`model`, `services`, `data`, `modules`) ficam soltos, com o teste ao lado: `rules.ts` e `rules.test.ts`.

**Ambientes:** `development`, `preview` (homologação) e `production`, cada um com nome, bundle id e variáveis próprios (`app.config.ts` e `eas.json`).

**CI:** a cada push e pull request, o GitHub Actions roda typecheck, lint, formatação e testes do app; checa e testa a Edge Function; sobe o Supabase, aplica as migrações, roda o pgTAP e confere se os tipos gerados batem com os do repositório.

**Versionamento:** SemVer na versão do app, Conventional Commits e branch principal protegida pelo CI.

## Testes

| Camada              | Ferramenta                                          | O que cobre                                                                                                                |
| ------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Regras              | Jest                                                | Transições de status, validação dos formulários, ordenação, conflitos, busca de profissionais, datas                       |
| Fila offline        | Jest + SQLite real (`node:sqlite`) + servidor falso | Agrupamento de edições, retry, idempotência, conflito, sessão expirada, corrida entre envio e nova edição, pull com cursor |
| Sessão              | Jest                                                | Cifragem, chave nova a cada gravação, limpeza no logout                                                                    |
| Telas e componentes | Jest + Testing Library                              | Todas as telas e componentes, usando os serviços reais sobre SQLite                                                        |
| Banco               | pgTAP                                               | RLS, permissões, transições, idempotência, pedido e cancelamento                                                           |
| Edge Function       | Deno test                                           | Token ausente ou expirado, lote inválido, ordem das operações, conflito e rejeição definitiva                              |

```bash
npm test             # app
npm run db:test      # banco (Supabase local)
npm run functions:check
```
