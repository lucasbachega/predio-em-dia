import { z } from 'zod';

import { TicketCreateData, TicketPatch, TicketRecord } from './ticket.ts';

export const MAX_OPS_PER_PUSH = 25;

const OpBase = z.object({
  opId: z.uuid(),
  entity: z.literal('ticket'),
  entityId: z.uuid(),
});

const BaseVersion = z.number().int().positive();

export const TicketOp = z.discriminatedUnion('kind', [
  OpBase.extend({ kind: z.literal('create'), data: TicketCreateData }),
  OpBase.extend({ kind: z.literal('update'), baseVersion: BaseVersion, patch: TicketPatch }),
  OpBase.extend({ kind: z.literal('delete'), baseVersion: BaseVersion }),
]);

export const SyncPushRequest = z.object({
  ops: z.array(TicketOp).min(1).max(MAX_OPS_PER_PUSH),
});

export const OpResult = z.discriminatedUnion('status', [
  z.object({ opId: z.uuid(), status: z.literal('applied'), record: TicketRecord }),
  z.object({ opId: z.uuid(), status: z.literal('duplicate'), record: TicketRecord }),
  z.object({ opId: z.uuid(), status: z.literal('conflict'), current: TicketRecord.nullable() }),
  z.object({
    opId: z.uuid(),
    status: z.literal('rejected'),
    code: z.string(),
    retryable: z.boolean(),
  }),
]);

export const SyncPushResponse = z.object({ results: z.array(OpResult) });

export type TicketOp = z.infer<typeof TicketOp>;
export type SyncPushRequest = z.infer<typeof SyncPushRequest>;
export type OpResult = z.infer<typeof OpResult>;
export type SyncPushResponse = z.infer<typeof SyncPushResponse>;
