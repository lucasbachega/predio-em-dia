# ADR-0010: Sessão cifrada com chave no Keychain/Keystore

- **Status:** aceita (2026-12-24, revista em 2026-12-28)

## Contexto

A sessão do Supabase passa de 2 KB, e o Keychain/Keystore pode recusar valores desse tamanho. Guardá-la em texto puro no armazenamento comum é inseguro.

## Decisão

Uma chave AES-256 aleatória fica no `expo-secure-store`. A sessão é cifrada com AES-GCM nativo do `expo-crypto` e guardada no `expo-sqlite/kv-store`. Sem biblioteca de criptografia em JavaScript.

## Consequências

- Sessão protegida pelo hardware do aparelho. Uma chave nova a cada gravação.
- O GCM detecta conteúdo alterado: nesse caso o app trata como "sem sessão" e pede login de novo.
- No logout, chave e conteúdo são apagados.
