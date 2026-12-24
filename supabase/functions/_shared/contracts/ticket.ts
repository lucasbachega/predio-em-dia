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

export type TicketCategory = z.infer<typeof TicketCategory>;
export type TicketUrgency = z.infer<typeof TicketUrgency>;
export type TicketStatus = z.infer<typeof TicketStatus>;
export type TicketCreateData = z.infer<typeof TicketCreateData>;
export type TicketPatch = z.infer<typeof TicketPatch>;
export type TicketRecord = z.infer<typeof TicketRecord>;
