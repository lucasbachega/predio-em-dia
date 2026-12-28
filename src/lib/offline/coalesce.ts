import { compactJson, type JsonObject } from '@/utils/json';

import type { MergeRules, NewOperation, OperationKind, OutboxOperation } from './types';

export type CoalesceDecision =
  | { readonly type: 'append' }
  | {
      readonly type: 'replace';
      readonly kind: OperationKind;
      readonly payload: JsonObject;
      readonly baseVersion: number | null;
    }
  | { readonly type: 'cancel' };

type LastOperation = Pick<
  OutboxOperation,
  'kind' | 'payload' | 'baseVersion' | 'status' | 'attempts'
>;
type IncomingOperation = Pick<NewOperation, 'kind' | 'payload'>;

const APPEND: CoalesceDecision = { type: 'append' };

function merge(base: JsonObject, patch: JsonObject): JsonObject {
  return { ...compactJson(base), ...compactJson(patch) };
}

function invalid(last: OperationKind, next: OperationKind): never {
  throw new Error(`Operação "${next}" não pode seguir "${last}" na mesma entidade`);
}

export function coalesce(
  last: LastOperation | null,
  next: IncomingOperation,
  rules: MergeRules,
): CoalesceDecision {
  if (last === null) return APPEND;
  if (last.kind === 'delete') invalid(last.kind, next.kind);
  if (next.kind === 'create') invalid(last.kind, next.kind);

  // Só funde com o que nunca saiu do aparelho. Uma operação que já foi tentada pode ter sido
  // aplicada no servidor; mudar o conteúdo dela faria o reenvio responder "duplicate"
  // e descartar a mudança nova.
  if (last.status !== 'pending' || last.attempts > 0) return APPEND;

  if (last.kind === 'create') {
    if (next.kind === 'delete') return { type: 'cancel' };
    const onlyCreateFields = Object.keys(compactJson(next.payload)).every((key) =>
      rules.createKeys.has(key),
    );
    return onlyCreateFields
      ? {
          type: 'replace',
          kind: 'create',
          payload: merge(last.payload, next.payload),
          baseVersion: null,
        }
      : APPEND;
  }

  // update seguido de delete não é fundido: o "Desfazer" remove o delete e a edição continua na fila.
  if (next.kind === 'delete') return APPEND;
  return {
    type: 'replace',
    kind: 'update',
    payload: merge(last.payload, next.payload),
    baseVersion: last.baseVersion,
  };
}
