# ADR-0001: Expo SDK 58 managed com Expo Router e TypeScript strict

- **Status:** aceita (2026-12-24)

## Contexto

O app precisa rodar em iOS e Android e ser entregue como APK sem setup nativo local.

## Decisão

Expo SDK 58 (React Native 0.88) no fluxo managed, rotas em `src/app` com Expo Router e TypeScript em modo estrito com checagens extras (`noUncheckedIndexedAccess`, `noImplicitReturns`, `noImplicitOverride`).

## Consequências

Builds pelo EAS; pastas `ios/` e `android/` são geradas, nunca editadas à mão. `exactOptionalPropertyTypes` fica desligado pelo atrito com os tipos de React Native e Paper.
