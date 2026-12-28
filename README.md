# Prédio em Dia

App para síndicos de prédios pequenos registrarem os problemas de manutenção do prédio e chamarem um profissional pelo Gisul. Funciona sem internet: o chamado é salvo no celular e enviado quando a conexão volta.

Feito em React Native + TypeScript (Expo SDK 58) para o desafio técnico de Mobile Engineer do Gisul.

- [Como testar](#como-testar)
- [Como rodar o projeto](#como-rodar-o-projeto)
- [1. O problema e para quem é](#1-o-problema-e-para-quem-é)
- [2. Principais decisões e o que ficou de fora](#2-principais-decisões-e-o-que-ficou-de-fora)
- [3. Modelo de dados](#3-modelo-de-dados)
- [4. Cuidados de segurança](#4-cuidados-de-segurança)
- [5. Como eu mediria o sucesso](#5-como-eu-mediria-o-sucesso)
- [Requisitos do desafio](#requisitos-do-desafio)
- [Arquitetura](#arquitetura)
- [Testes](#testes)

## Como testar

A forma mais rápida é instalar o APK de homologação, que já aponta para um backend no Supabase Cloud:

1. Baixe o APK pelo link do build EAS enviado junto com a entrega.
2. Entre com a conta de demonstração enviada no mesmo e-mail.
3. Roteiro sugerido:
   - Crie um chamado, edite e marque como resolvido.
   - Ative o modo avião, crie outro chamado e edite. Tudo funciona e o cartão fica marcado como pendente.
   - Desative o modo avião e puxe a lista para baixo: a marca some e os dados chegam ao servidor.
   - Abra um chamado aberto, toque em **Chamar profissional**, escolha alguém, uma data e confirme. O chamado passa para "Em andamento" com o protocolo do pedido.
   - Cancele o pedido e veja o chamado voltar para "Aberto".

O pedido ao Gisul é simulado: nenhum profissional é avisado e nada é cobrado.

## Como rodar o projeto

### Pré-requisitos

- Node 22.13 ou mais novo
- Xcode (simulador iOS) ou Android Studio (emulador)
- Uma conta grátis no [Supabase](https://supabase.com) **ou** Docker, para o Supabase local

O app usa módulos nativos (SQLite, Secure Store), então roda num development build, não no Expo Go.

### Opção A: Supabase Cloud (sem Docker)

```bash
npm install
cp .env.example .env
```

1. Crie um projeto no Supabase. Guarde o _project ref_ (o trecho `xxxx` de `https://xxxx.supabase.co`).
2. Aplique o banco e publique a Edge Function:

   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase db push --remote --include-seed
   npx supabase functions deploy sync-push --project-ref <project-ref>
   ```

3. No painel do Supabase, em **Project Settings → API Keys**, copie a URL e a _publishable key_ para o `.env`:

   ```bash
   EXPO_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```

4. Em **Authentication → Users → Add user**, crie um usuário com e-mail e senha e marque _Auto Confirm User_.
5. Rode o app:

   ```bash
   npm run ios       # ou npm run android
   ```

### Opção B: Supabase local (com Docker)

```bash
npm install
cp .env.example .env              # a URL local já vem preenchida
npx supabase start                # Postgres, Auth e API em containers
npx supabase db reset             # migrações e dados do catálogo
npx supabase status               # copie a "Publishable key" para o .env
npm run db:users                  # cria sindica@predio.dev e sindico2@predio.dev
npm run ios                       # ou npm run android
```

A senha dos usuários locais é `predio-dev-123`. O script se recusa a rodar contra qualquer URL que não seja `localhost`.

### Gerar o APK

```bash
npx eas-cli build --platform android --profile preview
```

O perfil `preview` gera um APK de distribuição interna com o nome "Prédio em Dia (hml)". As variáveis `EXPO_PUBLIC_*` vêm do ambiente `preview` cadastrado no EAS.

### Comandos

| Comando                   | O que faz                                                     |
| ------------------------- | ------------------------------------------------------------- |
| `npm run check`           | Typecheck, lint e testes do app                               |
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
| **Features com pastas por papel: screens, components, hooks, model, services, data** | Regras puras ficam testáveis sem React nem banco. Portas só nas fronteiras de I/O (banco local, rede, backend). As fronteiras são verificadas pelo ESLint: uma feature não importa outra, e só `src/components` importa o React Native Paper.                                                                                                                                                                  |
| **React Native Paper atrás de uma camada própria (`src/components`)**                | As telas usam `Button`, `TextField`, `Card` etc. do app. Trocar o Paper pelo design system do Gisul mexe em uma pasta, não nas telas.                                                                                                                                                                                                                                                                          |
| **TanStack Query para leitura, com atualização otimista no cache**                   | As telas leem por queries. Depois de cada escrita, o resultado entra no cache na hora e uma releitura do SQLite confirma em seguida.                                                                                                                                                                                                                                                                           |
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
- A sessão é cifrada com AES-256 antes de ir para o armazenamento do app. A chave fica no Keychain (iOS) ou Keystore (Android) via `expo-secure-store`, sem backup e sem migração para outro aparelho. Uma chave nova é gerada a cada gravação.
- Ao sair, o app para a fila, apaga a sessão, o banco local e o cache. Se houver alterações não enviadas, avisa antes.
- O banco local (SQLite) não é cifrado: os chamados ficam na área privada do app, que outros apps não leem. Cifrar com SQLCipher é o próximo passo se os chamados passarem a ter dados sensíveis.

**Dados**

- RLS em todas as tabelas: cada usuário só enxerga os próprios chamados e pedidos.
- O app não escreve direto nas tabelas. Os privilégios de `insert`, `update` e `delete` foram revogados, e toda escrita passa por funções SQL `security definer` com `search_path` fixo, que conferem o dono e as regras.
- A Edge Function não usa a _secret key_. Ela recusa chamadas sem token, valida o lote com zod e chama o banco com o JWT do próprio usuário, então RLS e `auth.uid()` continuam valendo.
- Limites de tamanho e valores permitidos existem no app (zod) e no banco (constraints).

**Segredos**

- O app só conhece a URL e a _publishable key_ do Supabase, que são públicas por definição e limitadas pelas regras de RLS.
- A _secret key_ nunca vai para o app, para o `.env` nem para a Edge Function. Fica só no painel do Supabase e no script de usuários locais.
- `.env` fica fora do git. Nos builds, as variáveis vêm dos ambientes do EAS.
- O script que cria usuários de teste se recusa a rodar fora do Supabase local.

## 5. Como eu mediria o sucesso

**Métrica principal:** chamados resolvidos por prédio ativo por mês. Ela só cresce se o síndico registra, acompanha e fecha os consertos pelo app.

**Uso e retenção**

- Ativação: síndicos que criam 3 ou mais chamados na primeira semana.
- Retenção: prédios com pelo menos um chamado novo em cada um dos últimos 3 meses.
- Tempo até resolver: mediana entre abertura e resolução, por urgência.

**Impacto para o Gisul**

- Conversão: percentual de chamados que viram pedido no Gisul.
- Recorrência: pedidos por prédio por trimestre e percentual de prédios com mais de um pedido.
- Pedidos cancelados ou refeitos com outro profissional, como sinal de problema na escolha.

**Saúde técnica**

- Percentual de operações que chegam ao servidor na primeira tentativa e tempo médio na fila.
- Operações que terminam em falha definitiva ou conflito (deveria ficar perto de zero).
- Taxa de crash e tempo de abertura do app.

Para medir, eu registraria eventos de produto (chamado criado, resolvido, pedido feito) sem conteúdo dos chamados, e usaria um serviço de crash como o Sentry.

## Requisitos do desafio

| Requisito                                       | Onde está                                                                                            |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Login com sessão guardada de forma segura       | Supabase Auth + sessão cifrada com chave no Keychain/Keystore (`src/features/auth`)                  |
| Cadastro no backend com criar, editar e excluir | Chamados (`src/features/tickets`), sincronizados com o Postgres. A exclusão tem "Desfazer"           |
| Pelo menos um fluxo offline                     | Criar, editar, resolver, reabrir e excluir funcionam sem internet (`src/modules/offline`)            |
| Estados de carregando, vazio e erro             | `ScreenState` em todas as telas, com skeleton, vazio com ação e erro com "Tentar de novo"            |
| Testes nas partes críticas                      | Fila, regras do domínio, conflitos, sessão cifrada, telas principais e banco (ver [Testes](#testes)) |
| iOS e Android                                   | Expo SDK 58 com development build nas duas plataformas. APK pelo EAS (perfil `preview`)              |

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
      hooks/              TicketsProvider/ e o cache otimista
      model/              tipos, regras e validação. Puro: sem React, banco ou rede
      services/           casos de uso (TicketService) e as portas que eles usam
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
    connectivity/         estado da conexão (NetInfo) e ConnectivityProvider/
    core/                 Result, erros, datas, dinheiro, JSON, logger
  setup/                  AppProviders/, RootNavigator/, SignedInGate/ e criação dos serviços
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

**Onde colocar código novo**

| Vou criar...                           | Fica em                                                                        |
| -------------------------------------- | ------------------------------------------------------------------------------ |
| Uma tela                               | `features/<feature>/screens/<Nome>Screen/` e uma rota em `src/app` que a monta |
| Um componente usado só por uma feature | `features/<feature>/components/<Nome>/`                                        |
| Um componente visual genérico          | `components/primitives/<Nome>/` ou `components/patterns/<Nome>/`               |
| Uma regra de negócio ou validação      | `features/<feature>/model/`                                                    |
| Um caso de uso                         | `features/<feature>/services/`                                                 |
| Acesso a banco, API ou SDK             | `features/<feature>/data/`                                                     |
| Um texto da interface                  | `features/<feature>/labels.ts` ou `messages.ts`                                |
| Algo de infraestrutura sem tela        | `modules/<nome>/`                                                              |
| Uma feature nova                       | Copie o formato de `features/orders` e exporte só o necessário no `index.ts`   |

**Regras de dependência**, verificadas pelo ESLint:

- `screens` e `components` usam `hooks` e `services`; `services` usa `model`; `data` implementa as portas de `services`.
- `model` não importa React, Expo, Supabase nem SQLite.
- Uma feature não importa outra. Quando uma tela precisa de duas features, a rota em `src/app` compõe as duas.
- `components` e `modules` não importam features. Só `components` importa o React Native Paper.

**Ambientes:** `development`, `preview` (homologação) e `production`, cada um com nome, bundle id e variáveis próprios (`app.config.ts` e `eas.json`).

**CI:** a cada push e pull request, o GitHub Actions roda typecheck, lint, formatação e testes do app; checa e testa a Edge Function; sobe o Supabase, aplica as migrações, roda o pgTAP e confere se os tipos gerados batem com os do repositório.

**Versionamento:** SemVer na versão do app, Conventional Commits e branch principal protegida pelo CI.

## Testes

| Camada        | Ferramenta                                          | O que cobre                                                                                                                |
| ------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Domínio       | Jest                                                | Transições de status, validação dos formulários, ordenação, conflitos, busca de profissionais, datas                       |
| Fila offline  | Jest + SQLite real (`node:sqlite`) + servidor falso | Agrupamento de edições, retry, idempotência, conflito, sessão expirada, corrida entre envio e nova edição, pull com cursor |
| Sessão        | Jest                                                | Cifragem, chave nova a cada gravação, limpeza no logout                                                                    |
| Telas         | Jest + Testing Library                              | Lista, detalhe, formulários, pedido, login e estados de tela, usando os serviços reais sobre SQLite                        |
| Banco         | pgTAP                                               | RLS, permissões, transições, idempotência, pedido e cancelamento                                                           |
| Edge Function | Deno test                                           | Token ausente ou expirado, lote inválido, ordem das operações, conflito e rejeição definitiva                              |

```bash
npm test             # app
npm run db:test      # banco (Supabase local)
npm run functions:check
```
