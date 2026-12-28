import type { Result } from '@/modules/core/result';

import { OrderQueryError } from '../messages';
import type { OrderError } from '../services';

// O serviço devolve Result; o TanStack Query espera exceção para marcar erro.
export async function unwrap<T>(work: Promise<Result<T, OrderError>>): Promise<T> {
  const result = await work;
  if (!result.ok) throw new OrderQueryError(result.error);
  return result.value;
}
