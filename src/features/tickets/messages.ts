import { ServiceError } from '@/utils/result';

import type { TicketError } from './model/ticket';

// Textos de erro e de aviso dos chamados. Os rótulos de enums ficam em labels.ts.

// Para telas que abrem um chamado que não existe mais (detalhe, edição e as telas do pedido).
export const TICKET_NOT_FOUND = {
  title: 'Chamado não encontrado',
  message: 'Ele pode ter sido excluído.',
} as const;

const TICKET_ERROR_MESSAGE: Readonly<Record<TicketError, string>> = {
  not_found: 'Chamado não encontrado. Ele pode ter sido excluído.',
  invalid_transition: 'Essa mudança de status não é permitida para este chamado.',
  ticket_in_progress: 'Para excluir, primeiro resolva o chamado.',
  ticket_deleted: 'Este chamado foi excluído.',
  undo_unavailable: 'Não dá mais para desfazer. A exclusão já foi enviada.',
};

function isTicketError(reason: unknown): reason is TicketError {
  return typeof reason === 'string' && Object.hasOwn(TICKET_ERROR_MESSAGE, reason);
}

const UNEXPECTED_SAVE_ERROR = 'Não foi possível salvar. Tente de novo.';

// Texto para mostrar quando uma escrita de chamado falha.
export function ticketErrorMessage(error: unknown): string {
  if (error instanceof ServiceError && isTicketError(error.reason)) {
    return TICKET_ERROR_MESSAGE[error.reason];
  }
  return UNEXPECTED_SAVE_ERROR;
}

export const DISCARDED = 'Alteração descartada';

export function discardErrorMessage(error: unknown): string {
  return error instanceof ServiceError && error.reason === 'offline'
    ? 'Sem internet. Conecte-se para descartar a alteração.'
    : 'Não foi possível completar agora. Tente de novo.';
}

const SYNC_ERROR_MESSAGE: Readonly<Record<string, string>> = {
  invalid_transition: 'Essa mudança de status não é mais possível.',
  ticket_in_progress: 'O chamado está em andamento e não pode ser excluído.',
  invalid_local_op: 'Esta alteração não pôde ser enviada.',
};

export function syncErrorMessage(code: string | null): string {
  return (
    (code === null ? undefined : SYNC_ERROR_MESSAGE[code]) ??
    'Tentamos enviar várias vezes, sem sucesso.'
  );
}

const SYNC_NOTICE_MESSAGE: Readonly<Record<string, string>> = {
  deleted_elsewhere: 'Um chamado que você editou foi excluído em outro celular.',
  status_changed_elsewhere:
    'O status de um chamado mudou em outro celular. Suas outras alterações foram mantidas.',
  delete_cancelled_in_progress: 'Um chamado já estava com um profissional e não foi excluído.',
};

export function syncNoticeMessage(code: string): string | null {
  return SYNC_NOTICE_MESSAGE[code] ?? null;
}

export function pendingLabel(count: number): string {
  return count === 1 ? '1 alteração' : `${String(count)} alterações`;
}
