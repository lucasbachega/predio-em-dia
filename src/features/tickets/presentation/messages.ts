import type { AppError, RuleCode } from '@/core/errors';

const RULE_MESSAGE: Partial<Record<RuleCode, string>> = {
  invalid_transition: 'Essa mudança de status não é permitida para este chamado.',
  ticket_in_progress: 'Chamado em andamento não pode ser excluído. Resolva primeiro.',
  ticket_deleted: 'Este chamado foi excluído.',
  undo_unavailable: 'Não deu mais para desfazer: a exclusão já foi enviada.',
};

export function ticketErrorMessage(error: AppError): string {
  if (error.kind === 'not_found') return 'Chamado não encontrado. Ele pode ter sido excluído.';
  if (error.kind === 'rule') {
    return RULE_MESSAGE[error.code] ?? 'Essa ação não é permitida para este chamado.';
  }
  return 'Não foi possível concluir. Tente de novo.';
}

export const UNEXPECTED_SAVE_ERROR = 'Não foi possível salvar neste aparelho. Tente de novo.';

const SYNC_ERROR_MESSAGE: Readonly<Record<string, string>> = {
  invalid_transition: 'O servidor não aceitou a mudança de status.',
  ticket_in_progress: 'O chamado está em andamento e não pode ser excluído.',
  invalid_local_op: 'A alteração ficou num formato que o servidor não aceita.',
};

export function syncErrorMessage(code: string | null): string {
  return (
    (code === null ? undefined : SYNC_ERROR_MESSAGE[code]) ??
    'O servidor recusou esta alteração várias vezes.'
  );
}

const SYNC_NOTICE_MESSAGE: Readonly<Record<string, string>> = {
  deleted_elsewhere: 'Um chamado foi excluído em outro aparelho; a sua edição foi descartada.',
  status_changed_elsewhere:
    'O status de um chamado mudou em outro aparelho; o resto da sua edição foi mantido.',
  delete_cancelled_in_progress:
    'Um chamado entrou em andamento antes da exclusão chegar; ele foi mantido.',
};

export function syncNoticeMessage(code: string): string | null {
  return SYNC_NOTICE_MESSAGE[code] ?? null;
}

export function pendingLabel(count: number): string {
  return count === 1 ? '1 alteração' : `${String(count)} alterações`;
}
