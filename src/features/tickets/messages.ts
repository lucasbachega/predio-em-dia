import type { AppError, RuleCode } from '@/modules/core/errors';

const RULE_MESSAGE: Partial<Record<RuleCode, string>> = {
  invalid_transition: 'Essa mudança de status não é permitida para este chamado.',
  ticket_in_progress: 'Para excluir, primeiro resolva o chamado.',
  ticket_deleted: 'Este chamado foi excluído.',
  undo_unavailable: 'Não dá mais para desfazer. A exclusão já foi enviada.',
};

export function ticketErrorMessage(error: AppError): string {
  if (error.kind === 'not_found') return 'Chamado não encontrado. Ele pode ter sido excluído.';
  if (error.kind === 'rule') {
    return RULE_MESSAGE[error.code] ?? 'Essa ação não é permitida para este chamado.';
  }
  return 'Não foi possível concluir. Tente de novo.';
}

export const UNEXPECTED_SAVE_ERROR = 'Não foi possível salvar. Tente de novo.';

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
