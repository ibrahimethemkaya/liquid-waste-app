import { z } from 'zod';
import { getDefaultRegion, requireRole } from '@/lib/auth';
import { fail, ok, parseBody } from '@/lib/api';
import { addStop, applyBoardOrder } from '@/db/queries/routes';

const addSchema = z.object({
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'validation.pickDate'),
  assignedUserId: z.string().uuid().nullable(),
  assetId: z.string().uuid(),
  serviceTypeId: z.string().uuid(),
  adminNotes: z
    .string()
    .trim()
    .max(2000)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .default(null),
});

/** The whole board layout, not a single move: the client sends the arrangement
 *  it is showing and the server makes the database match it. A dropped card can
 *  therefore never leave the board and the database disagreeing. */
const reorderSchema = z.object({
  serviceDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  columns: z
    .array(
      z.object({
        assignedUserId: z.string().uuid().nullable(),
        workOrderIds: z.array(z.string().uuid()).max(200),
      }),
    )
    .max(50),
});

export async function POST(request: Request) {
  try {
    const user = await requireRole('admin');
    const body = await parseBody(request, addSchema);
    const region = await getDefaultRegion(user.organizationId);

    const result = await addStop({
      organizationId: user.organizationId,
      regionId: region.id,
      actorUserId: user.id,
      ...body,
    });
    return ok(result, 201);
  } catch (error) {
    return fail(error);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await requireRole('admin');
    const body = await parseBody(request, reorderSchema);
    const region = await getDefaultRegion(user.organizationId);

    await applyBoardOrder({
      organizationId: user.organizationId,
      regionId: region.id,
      actorUserId: user.id,
      serviceDate: body.serviceDate,
      columns: body.columns,
    });
    return ok({ applied: true });
  } catch (error) {
    return fail(error);
  }
}
