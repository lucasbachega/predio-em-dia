import type { TicketCreateData, TicketPatch } from '@contracts/ticket.ts';

import type { JsonObject } from '@/utils/json';
import type { OperationKind } from '@/modules/offline';

import type { Ticket } from '../model/ticket';

// Como cada mudança de chamado vira uma operação da fila offline. Só monta os dados:
// quem grava é o ticket-store e quem envia para a API é a fila (modules/offline).

export interface QueueOperation {
  readonly kind: OperationKind;
  readonly payload: JsonObject;
  // A fila só envia a partir deste instante (usado pelo "Desfazer" da exclusão).
  readonly notBefore?: number;
}

// Tempo em que o "Desfazer" da exclusão ainda funciona: o delete espera na fila sem sair do celular.
export const UNDO_WINDOW_MS = 8_000;

export function createOperation(ticket: Ticket): QueueOperation {
  const { title, description, location, category, urgency } = ticket;
  const data: TicketCreateData = { title, description, location, category, urgency };
  return { kind: 'create', payload: { ...data } };
}

// Leva só os campos que mudaram: menos conflito quando dois celulares editam o mesmo chamado.
export function updateOperation(patch: TicketPatch): QueueOperation {
  return { kind: 'update', payload: patch };
}

export function deleteOperation(now: Date): QueueOperation {
  return { kind: 'delete', payload: {}, notBefore: now.getTime() + UNDO_WINDOW_MS };
}
