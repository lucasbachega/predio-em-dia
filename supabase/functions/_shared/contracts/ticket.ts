import { z } from 'zod';

export const TICKET_CATEGORIES = [
  'electrical',
  'plumbing',
  'gates',
  'painting',
  'cleaning',
] as const;
export const TICKET_URGENCIES = ['low', 'medium', 'high'] as const;
export const TICKET_STATUSES = ['open', 'in_progress', 'resolved'] as const;

export const TicketCategory = z.enum(TICKET_CATEGORIES);
export const TicketUrgency = z.enum(TICKET_URGENCIES);
export const TicketStatus = z.enum(TICKET_STATUSES);

const Title = z.string().trim().min(3).max(80);
const Description = z.string().trim().max(500).nullable();
const Location = z.string().trim().min(1).max(60);
const Cents = z.number().int().nonnegative();
const Timestamp = z.iso.datetime({ offset: true });

export const TicketCreateData = z.object({
  title: Title,
  description: Description,
  location: Location,
  category: TicketCategory,
  urgency: TicketUrgency,
});

// O app só move o status entre aberto e resolvido; "em andamento" vem do pedido.
export const TicketPatch = z
  .object({
    title: Title,
    description: Description,
    location: Location,
    category: TicketCategory,
    urgency: TicketUrgency,
    status: z.enum(['open', 'resolved']),
    resolutionCostCents: Cents.nullable(),
    resolutionNote: z.string().trim().max(300).nullable(),
  })
  .partial()
  .refine((patch) => Object.keys(patch).length > 0, { message: 'patch vazio' });

export const TicketRecord = z.object({
  id: z.uuid(),
  title: z.string(),
  description: z.string().nullable(),
  location: z.string(),
  category: TicketCategory,
  urgency: TicketUrgency,
  status: TicketStatus,
  assignedProfessionalName: z.string().nullable(),
  resolvedAt: Timestamp.nullable(),
  resolutionCostCents: Cents.nullable(),
  resolutionNote: z.string().nullable(),
  version: z.number().int().positive(),
  createdAt: Timestamp,
  updatedAt: Timestamp,
  deletedAt: Timestamp.nullable(),
});

// Linha do Postgres (snake_case) → TicketRecord. Usado pela Edge Function e pelo pull do app.
export const TicketRow = z
  .object({
    id: z.string(),
    title: z.string(),
    description: z.string().nullable(),
    location: z.string(),
    category: z.string(),
    urgency: z.string(),
    status: z.string(),
    assigned_professional_name: z.string().nullable(),
    resolved_at: z.string().nullable(),
    resolution_cost_cents: z.number().nullable(),
    resolution_note: z.string().nullable(),
    version: z.number(),
    created_at: z.string(),
    updated_at: z.string(),
    deleted_at: z.string().nullable(),
  })
  .transform((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    location: row.location,
    category: row.category,
    urgency: row.urgency,
    status: row.status,
    assignedProfessionalName: row.assigned_professional_name,
    resolvedAt: row.resolved_at,
    resolutionCostCents: row.resolution_cost_cents,
    resolutionNote: row.resolution_note,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  }))
  .pipe(TicketRecord);

export type TicketCategory = z.infer<typeof TicketCategory>;
export type TicketUrgency = z.infer<typeof TicketUrgency>;
export type TicketStatus = z.infer<typeof TicketStatus>;
export type TicketCreateData = z.infer<typeof TicketCreateData>;
export type TicketPatch = z.infer<typeof TicketPatch>;
export type TicketRecord = z.infer<typeof TicketRecord>;
