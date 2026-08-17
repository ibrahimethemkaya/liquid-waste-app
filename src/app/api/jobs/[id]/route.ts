import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { fail, latSchema, lngSchema, ok, parseBody } from '@/lib/api';
import { recordArrival, saveServiceReport, skipStop } from '@/db/queries/jobs';

/**
 * The driver's three actions on a stop: arrive, record what was pumped, or skip
 * it with a reason. All three verify the stop is on the caller's own route
 * inside the query layer, so a guessed id gets nothing.
 */

const paramsSchema = z.object({ id: z.string().uuid() });

const arriveSchema = z.object({
  action: z.literal('arrive'),
  // Null is a normal outcome, not an error: the iPad may have refused the
  // location prompt or be in a basement. The job goes ahead either way.
  lat: latSchema.nullable(),
  lng: lngSchema.nullable(),
});

const reportSchema = z.object({
  action: z.literal('report'),
  gallonsPumped: z
    .string()
    .trim()
    .regex(/^\d{1,7}(\.\d{1,2})?$/, 'Enter gallons, like 350 or 350.5'),
  fieldNotes: z
    .string()
    .trim()
    .max(4000)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null),
  complete: z.boolean().default(true),
});

const skipSchema = z.object({
  action: z.literal('skip'),
  reason: z.string().trim().min(3, 'Say what stopped you.').max(500),
});

const bodySchema = z.discriminatedUnion('action', [arriveSchema, reportSchema, skipSchema]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole('any');
    const { id } = paramsSchema.parse(await context.params);
    const body = await parseBody(request, bodySchema);

    const common = {
      organizationId: user.organizationId,
      appUserId: user.id,
      workOrderId: id,
    };

    switch (body.action) {
      case 'arrive': {
        const result = await recordArrival({ ...common, lat: body.lat, lng: body.lng });
        return ok(result);
      }
      case 'report': {
        const result = await saveServiceReport({
          ...common,
          gallonsPumped: body.gallonsPumped,
          fieldNotes: body.fieldNotes,
          complete: body.complete,
        });
        return ok(result);
      }
      case 'skip': {
        await skipStop({ ...common, reason: body.reason });
        return ok({ skipped: true });
      }
    }
  } catch (error) {
    return fail(error);
  }
}
