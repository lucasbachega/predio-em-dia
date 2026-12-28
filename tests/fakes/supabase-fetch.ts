import { createSupabase } from '@/modules/api/client';

import { createMemoryStore } from './memory-store';

const CONFIG = {
  supabaseUrl: 'https://projeto-teste.supabase.co',
  supabasePublishableKey: 'chave-publica-falsa-para-testes',
};

export type FakeReply = { readonly status: number; readonly body?: unknown } | 'network_error';

export interface RecordedRequest {
  readonly url: URL;
  readonly method: string;
  readonly body: unknown;
}

// supabase-js de verdade sobre um fetch falso: testa URL, corpo e tradução de erros sem rede.
export function createFakeSupabase(reply: (request: RecordedRequest) => FakeReply) {
  const requests: RecordedRequest[] = [];
  const fetchImpl: typeof fetch = (input, init) => {
    const url = new URL(
      typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
    );
    const request: RecordedRequest = {
      url,
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : null,
    };
    requests.push(request);
    const answer = reply(request);
    if (answer === 'network_error') {
      return Promise.reject(new TypeError('Network request failed'));
    }
    return Promise.resolve(
      new Response(answer.body === undefined ? null : JSON.stringify(answer.body), {
        status: answer.status,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  };
  return { client: createSupabase(CONFIG, createMemoryStore(), fetchImpl), requests };
}
