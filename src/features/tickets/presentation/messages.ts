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
