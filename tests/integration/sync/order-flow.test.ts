import { createOrderService } from '@/features/orders/services/order-service';
import type { OrdersGateway } from '@/features/orders/services/ports';
import { createTicketSyncControls } from '@/features/tickets';

import { createFakeOrdersGateway, PROFESSIONALS } from '../../fakes/orders-gateway';
import { createSyncHarness, type SyncHarness } from '../../support/sync';
import { TICKET_FORM } from '../../support/tickets';

const PRO = PROFESSIONALS[1];
if (PRO === undefined) throw new Error('catálogo de teste vazio');

function setup(harness: SyncHarness, gateway?: OrdersGateway) {
  const fake = createFakeOrdersGateway(harness.server);
  const controls = createTicketSyncControls(harness.engine);
  const service = createOrderService({
    gateway: gateway ?? fake.gateway,
    sync: {
      flushTicket: (id) => harness.engine.flushEntity('ticket', id),
      refresh: controls.refresh,
    },
    isOnline: harness.connectivity.isOnline,
  });
  return { service, fake };
}

const request = (ticketId: string) => ({
  ticketId,
  professionalId: PRO.id,
  preferredDate: '2026-12-26',
  preferredPeriod: 'morning' as const,
  notes: null,
});

describe('pedido ao Gisul com a fila real', () => {
  it('chamado criado offline: ao reconectar, sobe o chamado, faz o pedido e traz "em andamento"', async () => {
    const harness = await createSyncHarness({ online: false });
    const { service, fake } = setup(harness);
    const ticket = await harness.service.create(TICKET_FORM);

    expect(await service.requestService(request(ticket.id))).toEqual({
      ok: false,
      error: 'offline',
    });

    harness.connectivity.set(true);
    const result = await service.requestService(request(ticket.id));

    expect(result.ok && result.value.protocol).toMatch(/^PD-/);
    expect(fake.orders.size).toBe(1);
    expect(await harness.service.get(ticket.id)).toMatchObject({
      ticket: { status: 'in_progress', assignedProfessionalName: 'Serralheria Pinheiro' },
      sync: 'synced',
    });
  });

  it('se o chamado não chega ao servidor, o pedido não é feito', async () => {
    const harness = await createSyncHarness();
    const { service, fake } = setup(harness);
    const ticket = await harness.service.create(TICKET_FORM);
    harness.server.fail({ kind: 'definitive', detail: 'invalid_request' });

    expect(await service.requestService(request(ticket.id))).toEqual({
      ok: false,
      error: 'ticket_not_synced',
    });
    expect(fake.orders.size).toBe(0);
  });

  it('cancelar devolve o chamado para aberto no aparelho', async () => {
    const harness = await createSyncHarness();
    const { service } = setup(harness);
    const ticket = await harness.service.create(TICKET_FORM);
    const created = await service.requestService(request(ticket.id));
    if (!created.ok) throw new Error('pedido deveria ter sido feito');

    const active = await service.activeOrder(ticket.id);
    expect(active.ok && active.value?.protocol).toBe(created.value.protocol);

    expect(await service.cancel(created.value.id)).toEqual({ ok: true, value: undefined });
    expect((await harness.service.get(ticket.id))?.ticket).toMatchObject({
      status: 'open',
      assignedProfessionalName: null,
    });
    expect(await service.activeOrder(ticket.id)).toEqual({ ok: true, value: null });
  });

  it('edição local feita durante o pedido: o servidor mantém "em andamento" e a edição é preservada', async () => {
    const harness = await createSyncHarness();
    const fake = createFakeOrdersGateway(harness.server);
    const ticket = await harness.service.create(TICKET_FORM);
    const gateway: OrdersGateway = {
      ...fake.gateway,
      requestService: async (input) => {
        const result = await fake.gateway.requestService(input);
        // O síndico edita o chamado enquanto a resposta do pedido não chegou.
        await harness.service.update(ticket.id, { ...TICKET_FORM, urgency: 'low' });
        return result;
      },
    };
    const { service } = setup(harness, gateway);

    await service.requestService(request(ticket.id));
    await harness.engine.syncNow();

    expect(harness.server.tickets.get(ticket.id)).toMatchObject({
      status: 'in_progress',
      urgency: 'low',
    });
    expect((await harness.service.get(ticket.id))?.ticket).toMatchObject({
      status: 'in_progress',
      urgency: 'low',
    });
  });

  it('falha ao atualizar depois do pedido não desfaz o pedido', async () => {
    const harness = await createSyncHarness();
    const fake = createFakeOrdersGateway(harness.server);
    const ticket = await harness.service.create(TICKET_FORM);
    await harness.engine.syncNow();
    const service = createOrderService({
      gateway: fake.gateway,
      sync: {
        flushTicket: (id) => harness.engine.flushEntity('ticket', id),
        refresh: () => Promise.reject(new Error('sem rede de novo')),
      },
      isOnline: () => true,
    });

    const result = await service.requestService(request(ticket.id));

    expect(result.ok).toBe(true);
    expect(await service.listProfessionals('gates')).toEqual({ ok: true, value: PROFESSIONALS });
  });
});
