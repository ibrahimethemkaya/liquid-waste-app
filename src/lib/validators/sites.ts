import { z } from 'zod';
import { latSchema, lngSchema } from '@/lib/api';

const trimmed = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null);

export const assetInputSchema = z.object({
  assetType: z.enum(['grease_trap', 'septic_tank', 'lift_station']),
  label: optionalText(80),
  capacityGallons: z.number().int().min(1).max(100_000),
  notes: optionalText(1000),
});

export const createSiteSchema = z.object({
  customer: z.union([
    z.object({ id: z.string().uuid() }),
    z.object({ name: trimmed(160), accountNo: trimmed(40) }),
  ]),
  site: z.object({
    name: trimmed(160),
    address: trimmed(300),
    lat: latSchema,
    lng: lngSchema,
    accessNotes: optionalText(2000),
    gateCode: optionalText(40),
    contactName: optionalText(120),
    contactPhone: optionalText(40),
  }),
  assets: z.array(assetInputSchema).min(1, 'validation.atLeastOneTank').max(12),
});

export const moveSiteSchema = z.object({
  action: z.literal('move'),
  lat: latSchema,
  lng: lngSchema,
});

export const updateSiteSchema = z.object({
  action: z.literal('update'),
  name: trimmed(160).optional(),
  address: trimmed(300).optional(),
  accessNotes: optionalText(2000).optional(),
  gateCode: optionalText(40).optional(),
  contactName: optionalText(120).optional(),
  contactPhone: optionalText(40).optional(),
});

export const patchSiteSchema = z.discriminatedUnion('action', [moveSiteSchema, updateSiteSchema]);
