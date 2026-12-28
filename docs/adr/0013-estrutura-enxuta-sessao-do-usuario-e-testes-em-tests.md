# ADR-0013: Estrutura enxuta, uma sessão do usuário e testes em `tests/`

- **Status:** aceita (2026-12-28). Substitui em parte as ADRs [0002](0002-modulos-por-feature-com-portas-so-nas-fronteiras-de-io.md), [0008](0008-react-native-paper-atras-de-uma-camada-bridge.md), [0009](0009-tanstack-query-como-camada-de-leitura.md) e [0012](0012-pastas-app-components-features-modules-setup.md).

## Contexto

Com 3 features, `src` tinha 306 arquivos e 67 `index.ts`. Cada componente tinha uma pasta com 4 arquivos (componente, tipos, teste e barrel). As features tinham 6 camadas (`model`, `services`, `data`, `hooks`, `ports`, providers), e uma mudança pequena passava por vários arquivos. Cada feature tinha um provider só para injetar o próprio serviço (`TicketsProvider`, `OrdersProvider`). Como chamados e pedidos não podiam se importar, existia código só para ligar os dois: `TicketLoader`, `TicketForOrder`, `TicketSyncPort` e `TicketSyncControls`. Os testes de componente e de provider eram a maior parte das suítes e quebravam a cada mudança de layout, sem proteger nenhuma regra.

## Decisão

- **Mesmas poucas pastas em toda feature:** `model/` (tipos, regras e formulários; puro), `data/` (casos de uso, SQLite, fila e Supabase), `hooks/` (`queries.ts` e `mutations.ts`), `components/` e `screens/`, mais `labels.ts`, `messages.ts` e `index.ts`. Um arquivo por assunto, não por camada: o caso de uso e a gravação atômica ficam em `data/service.ts`; a tabela e a migração em `data/repository.ts`; as regras da fila, os conflitos e o adapter em `data/sync.ts`.
- **Um arquivo por componente**, com props e tipos no mesmo arquivo. `index.ts` só na fronteira pública: `components`, cada feature e `lib/offline`.
- **Uma sessão do usuário, um contexto:** `setup/user-session.ts` monta os serviços do usuário logado (chamados, pedidos, fila) e os hooks das features os leem com `useUserSession()` (`setup/session-context.ts`). Os dados continuam no TanStack Query. Não há provider por feature.
- **Pedidos dependem de chamados, só pelo index.** As telas de pedido recebem o `ticketId` e carregam o chamado com `useTicket`. Chamados nunca importam pedidos.
- **`modules/` vira `lib/`**, com um arquivo por assunto (`supabase.ts`, `database.ts`, `network.ts`...). A fila offline vai inteira para `lib/offline`, sem mudança de lógica.
- **expo-network no lugar do NetInfo:** uma dependência de terceiros a menos, com o mesmo comportamento (alcance desconhecido conta como online).
- **Testes em `tests/`, por área, só do que pode quebrar sem ninguém ver:** a fila offline, as regras e os conflitos, o serviço sobre SQLite real, os mapeamentos do Supabase, a sessão cifrada e os fluxos principais de tela. Componentes isolados, providers e helpers pequenos não têm teste próprio: as telas os cobrem.

## Consequências

- `src` passa de 306 para 114 arquivos e de 67 para 5 `index.ts`. A suíte passa de 408 para 260 testes, sem perder cobertura das regras (`model/` e `lib/offline` seguem acima de 90%).
- O ESLint continua barrando: `model` importando React, banco ou componentes; `lib` e `components` importando features; chamados importando pedidos; pedidos importando arquivos internos de chamados; features importando o `setup` além do `useUserSession`; e o Paper fora de `src/components`.
- Os hooks dependem de `setup/session-context.ts`. É a única exceção da regra "features não conhecem a montagem", e o arquivo só tem o contexto e um import de tipo.
- Um componente visual pode mudar sem teste vermelho. Os testes de tela pegam o que o usuário veria de errado.
