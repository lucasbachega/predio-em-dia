import type { OrderError } from '../application';

const MESSAGES: Readonly<Record<OrderError, string>> = {
  offline: 'Sem conexão. Chamar um profissional precisa de internet.',
  ticket_not_synced:
    'O chamado ainda não chegou ao servidor. Verifique a sincronização no chamado e tente de novo.',
  ticket_not_found: 'O chamado não foi encontrado no servidor. Ele pode ter sido excluído.',
  ticket_not_open: 'Este chamado não está mais aberto; talvez já tenha um pedido.',
  active_order_exists: 'Este chamado já tem um pedido ativo.',
  professional_invalid: 'Este profissional não atende a categoria do chamado.',
  date_in_past: 'A data escolhida já passou. Escolha outra.',
  order_not_found: 'Pedido não encontrado.',
  order_not_active: 'Este pedido já foi cancelado.',
  unauthorized: 'Sua sessão expirou. Entre de novo para continuar.',
  unavailable: 'Não foi possível falar com o servidor agora. Tente de novo.',
};

export function orderErrorMessage(error: OrderError): string {
  return MESSAGES[error];
}

// Erro com o código do pedido, para o TanStack Query saber que a busca falhou.
export class OrderQueryError extends Error {
  constructor(readonly code: OrderError) {
    super(code);
    this.name = 'OrderQueryError';
  }
}

export function queryErrorMessage(error: unknown): string {
  return error instanceof OrderQueryError ? orderErrorMessage(error.code) : MESSAGES.unavailable;
}
