import { ServiceError } from '@/utils/result';

import type { OrderError } from './services/ports';

const MESSAGES: Readonly<Record<OrderError, string>> = {
  offline: 'Sem internet. Conecte-se para continuar.',
  ticket_not_synced: 'Este chamado ainda não foi enviado. Tente de novo em instantes.',
  ticket_not_found: 'Este chamado não existe mais. Ele pode ter sido excluído.',
  ticket_not_open: 'Este chamado não está mais aberto. Ele pode já ter um pedido.',
  active_order_exists: 'Este chamado já tem um pedido ativo.',
  professional_invalid: 'Este profissional não atende a categoria do chamado.',
  date_in_past: 'A data escolhida já passou. Escolha outra.',
  order_not_found: 'Pedido não encontrado.',
  order_not_active: 'Este pedido já foi cancelado.',
  unauthorized: 'Sua sessão expirou. Entre de novo para continuar.',
  unavailable: 'Não foi possível completar agora. Tente de novo.',
};

function isOrderError(reason: unknown): reason is OrderError {
  return typeof reason === 'string' && Object.hasOwn(MESSAGES, reason);
}

// Texto para mostrar quando uma consulta ou escrita de pedido falha.
export function orderErrorMessage(error: unknown): string {
  if (error instanceof ServiceError && isOrderError(error.reason)) return MESSAGES[error.reason];
  return MESSAGES.unavailable;
}
