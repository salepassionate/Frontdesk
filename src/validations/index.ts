import { z } from 'zod';
import { industries, validateBusiness, type Industry } from '@/lib/booking';

const industryKeys = Object.keys(industries) as [Industry, ...Industry[]];

export const businessSchema = z.object({
  id: z.string().uuid(), name: z.string().min(2).max(80), industry: z.enum(industryKeys),
  timezone: z.string(), currency: z.enum(['ETB', 'USD', 'GBP']), phone: z.string().max(40),
  opening_hours: z.array(z.object({ day: z.number().int(), open: z.string(), close: z.string(), closed: z.boolean() })).length(7),
  ai_enabled: z.boolean().default(true),
  ai_greeting: z.string().max(300).default(''),
  ai_personality: z.string().max(2000).default(''),
  ai_faqs: z.array(z.object({ question: z.string().max(300), answer: z.string().max(1000) })).max(50).default([]),
  ai_transfer_contacts: z.array(z.object({ name: z.string().max(80), number: z.string().max(40), description: z.string().max(200) })).max(20).default([]),
}).refine(business => !validateBusiness(business), 'Invalid business settings');

export const serviceSchema = z.object({
  id: z.string().uuid(), business_id: z.string().uuid(), name: z.string().min(2).max(80),
  duration_minutes: z.number().int().min(5).max(480), price: z.coerce.number().min(0).max(1000000), active: z.boolean(),
});

export const appointmentSchema = z.object({
  id: z.string().uuid(), business_id: z.string().uuid(), service_id: z.string().uuid(),
  customer_name: z.string().min(2).max(80), customer_phone: z.string().max(40),
  starts_at: z.string().datetime({ offset: true }), ends_at: z.string().datetime({ offset: true }),
  status: z.enum(['scheduled', 'completed', 'cancelled']), notes: z.string().max(500),
  source: z.enum(['dashboard', 'ai']).optional(),
});

export const workspaceSchema = z.object({ business: businessSchema, services: z.array(serviceSchema), appointments: z.array(appointmentSchema) });