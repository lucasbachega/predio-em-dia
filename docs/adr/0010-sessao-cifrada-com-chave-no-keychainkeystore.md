# ADR-0010: Sessão cifrada com chave no Keychain/Keystore

- **Status:** aceita (2026-12-24)

## Contexto

A sessão do Supabase passa do limite prático de ~2 KB do Keychain, e guardá-la em texto puro é inseguro.

## Decisão

Chave AES-256 aleatória no `expo-secure-store`; sessão cifrada no `expo-sqlite/kv-store`.

## Consequências

Sessão protegida pelo hardware do aparelho; a limpeza no logout remove chave e conteúdo.
