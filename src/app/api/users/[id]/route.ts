import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { fail, ok, parseBody } from '@/lib/api';
import { changeUserRole, resetUserPassword, setUserActive } from '@/db/queries/users';

const paramsSchema = z.object({ id: z.string().uuid() });

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('role'), role: z.enum(['admin', 'field_user']) }),
  z.object({ action: z.literal('active'), active: z.boolean() }),
  z.object({ action: z.literal('password'), temporaryPassword: z.string().min(12).max(72) }),
]);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const actor = await requireRole('admin');
    const { id } = paramsSchema.parse(await context.params);
    const body = await parseBody(request, bodySchema);

    const common = { organizationId: actor.organizationId, actorUserId: actor.id, userId: id };

    switch (body.action) {
      case 'role':
        await changeUserRole({ ...common, role: body.role });
        return ok({ updated: true });
      case 'active':
        await setUserActive({ ...common, active: body.active });
        return ok({ updated: true });
      case 'password':
        await resetUserPassword({ ...common, temporaryPassword: body.temporaryPassword });
        return ok({ updated: true });
    }
  } catch (error) {
    return fail(error);
  }
}
