export interface RpcError {
  readonly message: string;
  readonly code?: string;
}

export interface RpcResponse {
  readonly data: unknown;
  readonly error: RpcError | null;
}

export interface RpcClient {
  rpc(fn: string, args: Record<string, unknown>): Promise<RpcResponse>;
}

const AUTH_ERROR_CODES = new Set(['PGRST301', 'PGRST302', 'PGRST303', '28000']);

export function isAuthError(error: RpcError): boolean {
  return AUTH_ERROR_CODES.has(error.code ?? '') || /jwt/i.test(error.message);
}
