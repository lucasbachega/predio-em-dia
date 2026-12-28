# ADR-0008: React Native Paper atrás de uma camada bridge

- **Status:** aceita (2026-12-24). Pasta e testes atualizados pela [ADR-0013](0013-estrutura-enxuta-sessao-do-usuario-e-testes-em-tests.md).

## Contexto

Telas acopladas à lib de UI tornariam cara a migração para o Paper 6 ou para um design system próprio.

## Decisão

Somente `src/components` importa o Paper (regra de lint). Componentes expõem props semânticas nossas; o tema do Paper é derivado dos nossos tokens.

## Consequências

Troca de lib muda só `src/components`, um componente por vez; os testes de tela confirmam que nada mudou para o usuário.
