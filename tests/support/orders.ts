import { PROFESSIONALS } from '../fakes/orders-gateway';

import { createSyncHarness } from './sync';
import { TICKET_FORM } from './tickets';

export function professional(index: number) {
  const found = PROFESSIONALS[index];
  if (found === undefined) throw new Error('catálogo de teste incompleto');
  return found;
}
export const AGIL = professional(0);
export const PINHEIRO = professional(1);

// Um chamado já criado (pendente de envio), pronto para virar pedido.
export async function setupOrderTicket({ online = true } = {}) {
  const harness = await createSyncHarness({ online });
  const ticket = await harness.service.create(TICKET_FORM);
  return { harness, ticket };
}
