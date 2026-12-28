import type { TicketPatch, TicketRecord } from '@contracts/ticket.ts';

import { aTicket } from '@tests/factories/ticket';

import { applyPatch, fromRecord, resolveTicketConflict } from '@/features/tickets/model/sync';

const NOW = '2026-12-24T12:00:00.000Z';

function aRecord(overrides: Partial<TicketRecord> = {}): TicketRecord {
  const { id, ...ticket } = aTicket();
  return { id, ...ticket, version: 4, ...overrides };
}

describe('fromRecord', () => {
  it('descarta a versão e mantém o resto', () => {
    const record = aRecord();
    const { version: _version, ...expected } = record;
    expect(fromRecord(record)).toEqual(expected);
  });
});

describe('applyPatch', () => {
  it('aplica só os campos presentes', () => {
    const ticket = aTicket({ title: 'A', location: 'Hall' });
    expect(applyPatch(ticket, { title: 'B', description: null }, NOW)).toEqual({
      ...ticket,
      title: 'B',
      description: null,
    });
  });

  it('resolver preenche a data se ainda não houver e grava custo e observação', () => {
    const result = applyPatch(
      aTicket(),
      { status: 'resolved', resolutionCostCents: 500, resolutionNote: 'ok' },
      NOW,
    );
    expect(result).toMatchObject({
      status: 'resolved',
      resolvedAt: NOW,
      resolutionCostCents: 500,
      resolutionNote: 'ok',
    });
    expect(
      applyPatch(aTicket({ resolvedAt: 'antes' }), { status: 'resolved' }, NOW).resolvedAt,
    ).toBe('antes');
  });

  it('reabrir limpa a resolução, a menos que o patch traga os valores', () => {
    const resolved = aTicket({
      status: 'resolved',
      resolvedAt: NOW,
      resolutionCostCents: 9,
      resolutionNote: 'x',
    });
    expect(applyPatch(resolved, { status: 'open' }, NOW)).toMatchObject({
      status: 'open',
      resolvedAt: null,
      resolutionCostCents: null,
      resolutionNote: null,
    });
    expect(applyPatch(resolved, { resolutionNote: 'y' }, NOW)).toMatchObject({
      status: 'resolved',
      resolutionCostCents: 9,
      resolutionNote: 'y',
    });
  });
});

describe('resolveTicketConflict', () => {
  const update = (patch: TicketPatch) => ({ kind: 'update' as const, patch });

  it.each([
    ['update', null, 'deleted_elsewhere'],
    ['update', aRecord({ deletedAt: NOW }), 'deleted_elsewhere'],
    ['delete', aRecord({ deletedAt: NOW }), null],
  ] as const)('%s com o chamado excluído no servidor (%#): descarta', (kind, current, notice) => {
    expect(resolveTicketConflict({ kind, patch: null }, current)).toEqual({ type: 'drop', notice });
  });

  it('create que já existe no servidor: fica a versão do servidor', () => {
    expect(resolveTicketConflict({ kind: 'create', patch: null }, aRecord())).toEqual({
      type: 'drop',
      notice: null,
    });
  });

  it('delete de chamado que entrou em andamento é cancelado com aviso', () => {
    expect(
      resolveTicketConflict({ kind: 'delete', patch: null }, aRecord({ status: 'in_progress' })),
    ).toEqual({ type: 'drop', notice: 'delete_cancelled_in_progress' });
  });

  it('delete sobre outra mudança é reenviado', () => {
    expect(resolveTicketConflict({ kind: 'delete', patch: null }, aRecord())).toEqual({
      type: 'resend',
      patch: null,
      notice: null,
    });
  });

  it('edição de campos é reenviada inteira', () => {
    expect(resolveTicketConflict(update({ title: 'Novo', urgency: 'low' }), aRecord())).toEqual({
      type: 'resend',
      patch: { title: 'Novo', urgency: 'low' },
      notice: null,
    });
  });

  it('status com transição válida a partir do servidor é mantido', () => {
    expect(
      resolveTicketConflict(update({ status: 'resolved' }), aRecord({ status: 'in_progress' })),
    ).toEqual({ type: 'resend', patch: { status: 'resolved' }, notice: null });
  });

  it('status inválido a partir do servidor sai do patch, com aviso; o resto segue', () => {
    expect(
      resolveTicketConflict(
        update({ status: 'open', title: 'Editado' }),
        aRecord({ status: 'in_progress' }),
      ),
    ).toEqual({ type: 'resend', patch: { title: 'Editado' }, notice: 'status_changed_elsewhere' });
  });

  it('se sobrar só o status inválido, descarta com aviso', () => {
    expect(
      resolveTicketConflict(update({ status: 'open' }), aRecord({ status: 'in_progress' })),
    ).toEqual({ type: 'drop', notice: 'status_changed_elsewhere' });
  });

  it('status que o servidor já tem: descarta em silêncio', () => {
    expect(
      resolveTicketConflict(update({ status: 'resolved' }), aRecord({ status: 'resolved' })),
    ).toEqual({ type: 'drop', notice: null });
  });
});
