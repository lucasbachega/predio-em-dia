const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };

export function json<T>(body: T, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

export function problem(status: number, code: string, details?: unknown): Response {
  return json({ error: { code, details: details ?? null } }, status);
}
