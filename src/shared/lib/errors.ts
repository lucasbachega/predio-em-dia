export type RuleCode =
  | 'ticket_not_found'
  | 'ticket_not_open'
  | 'ticket_in_progress'
  | 'ticket_deleted'
  | 'undo_unavailable'
  | 'professional_invalid'
  | 'date_in_past'
  | 'invalid_transition'
  | 'validation_failed';

export interface ValidationIssue {
  readonly path: string;
  readonly message: string;
}

export type AppError =
  | { readonly kind: 'network' }
  | { readonly kind: 'unauthorized' }
  | { readonly kind: 'validation'; readonly issues: readonly ValidationIssue[] }
  | { readonly kind: 'conflict'; readonly current: unknown }
  | { readonly kind: 'rule'; readonly code: RuleCode }
  | { readonly kind: 'not_found' }
  | { readonly kind: 'unexpected'; readonly cause: unknown };
