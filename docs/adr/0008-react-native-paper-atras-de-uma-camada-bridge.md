# ADR-0008: React Native Paper atrás de uma camada bridge

- **Status:** aceita (2026-12-24)

## Contexto

Telas acopladas à lib de UI tornariam cara a migração para o Paper 6 ou para um design system próprio.

## Decisão

Somente `src/ui` importa o Paper (regra de lint). Componentes expõem props semânticas nossas; o tema do Paper é derivado dos nossos tokens.

## Consequências

Troca de lib muda só `src/ui`, um componente por vez; os testes dos primitivos viram o contrato do DS novo.
