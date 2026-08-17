import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { fail, ok, parseBody } from '@/lib/api';
import { removeStop, updateStopNotes } from '@/db/queries/routes';

const paramsSchema = z.object({ id: z.string().uuid() });

const patchSchema = z.object({
  adminNotes: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v === '' ? null : v))
    .nullable(),
});

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole('admin');
    const { id } = paramsSchema.parse(await context.params);
    const body = await parseBody(request, patchSchema);

    await updateStopNotes({
      organizationId: user.organizationId,
      actorUserId: user.id,
      workOrderId: id,
      adminNotes: body.adminNotes,
    });
    return ok({ updated: true });
  } catch (error) {
    return fail(error);
  }
}

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole('admin');
    const { id } = paramsSchema.parse(await context.params);

    await removeStop({
      organizationId: user.organizationId,
      actorUserId: user.id,
      workOrderId: id,
    });
    return ok({ removed: true });
  } catch (error) {
    return fail(error);
  }
}
