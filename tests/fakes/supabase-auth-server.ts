// Servidor de Auth falso para testar o supabase-js de verdade, sem rede.
export const TEST_USER = {
  id: '11111111-1111-4111-8111-111111111111',
  email: 'sindica@predio.dev',
  aud: 'authenticated',
  role: 'authenticated',
  app_metadata: {},
  user_metadata: {},
  created_at: '2026-12-01T00:00:00.000Z',
};

function base64url(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export function makeSession(expiresInSeconds: number) {
  const now = Math.floor(Date.now() / 1000);
  const exp = now + expiresInSeconds;
  const accessToken = [
    base64url({ alg: 'HS256', typ: 'JWT' }),
    base64url({ sub: TEST_USER.id, email: TEST_USER.email, role: 'authenticated', exp }),
    'assinatura',
  ].join('.');
  return {
    access_token: accessToken,
    refresh_token: 'refresh-token',
    token_type: 'bearer',
    expires_in: expiresInSeconds,
    expires_at: exp,
    user: TEST_USER,
  };
}

export type FakeAuthMode = 'ok' | 'invalid_credentials' | 'offline';

export function createFakeAuthFetch(getMode: () => FakeAuthMode) {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = (input) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    calls.push(url);
    const mode = getMode();
    if (mode === 'offline') return Promise.reject(new TypeError('Network request failed'));
    if (mode === 'invalid_credentials') {
      return Promise.resolve(
        new Response(
          JSON.stringify({
            code: 'invalid_credentials',
            error_code: 'invalid_credentials',
            msg: 'Invalid login credentials',
          }),
          { status: 400, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    }
    if (url.includes('/logout')) return Promise.resolve(new Response(null, { status: 204 }));
    return Promise.resolve(
      new Response(JSON.stringify(makeSession(3600)), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  };
  return { fetchImpl, calls };
}
