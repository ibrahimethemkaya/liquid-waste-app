import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { fail, ok, parseBody } from '@/lib/api';
import { patchSiteSchema } from '@/lib/validators/sites';
import { moveSite, softDeleteSite, updateSite } from '@/db/queries/sites';

const paramsSchema = z.object({ id: z.string().uuid() });

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole('admin');
    const { id } = paramsSchema.parse(await context.params);
    const body = await parseBody(request, patchSiteSchema);

    if (body.action === 'move') {
      await moveSite({
        organizationId: user.organizationId,
        actorUserId: user.id,
        siteId: id,
        lat: body.lat,
        lng: body.lng,
      });
      return ok({ moved: true });
    }

    const { action: _action, ...patch } = body;
    if (Object.keys(patch).length === 0) return ok({ updated: false });

    await updateSite({
      organizationId: user.organizationId,
      actorUserId: user.id,
      siteId: id,
      patch,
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

    await softDeleteSite({
      organizationId: user.organizationId,
      actorUserId: user.id,
      siteId: id,
    });
    return ok({ archived: true });
  } catch (error) {
    return fail(error);
  }
}
