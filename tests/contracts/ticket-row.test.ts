import { TicketRow } from '@contracts/ticket.ts';

const ROW = {
  id: 'aaaaaaaa-0000-4000-8000-000000000001',
  user_id: '11111111-1111-1111-1111-111111111111',
  title: 'Portão',
  description: null,
  location: 'Garagem',
  category: 'gates',
  urgency: 'high',
  status: 'open',
  assigned_professional_name: null,
  resolved_at: null,
  resolution_cost_cents: null,
  resolution_note: null,
  version: 3,
  created_at: '2026-12-20T09:00:00.000001+00:00',
  updated_at: '2026-12-20T10:00:00.123456-03:00',
  deleted_at: null,
};

describe('TicketRow (linha do Postgres → TicketRecord)', () => {
  it('converte para camelCase e mantém os microssegundos do servidor', () => {
    expect(TicketRow.parse(ROW)).toMatchObject({
      id: ROW.id,
      assignedProfessionalName: null,
      version: 3,
      updatedAt: '2026-12-20T10:00:00.123456-03:00',
    });
  });

  it('recusa valores fora do contrato', () => {
    expect(TicketRow.safeParse({ ...ROW, status: 'archived' }).success).toBe(false);
  });
});
