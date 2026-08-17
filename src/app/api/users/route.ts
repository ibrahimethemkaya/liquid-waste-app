import { z } from 'zod';
import { requireRole } from '@/lib/auth';
import { fail, ok, parseBody } from '@/lib/api';
import { createUser } from '@/db/queries/users';

const createSchema = z.object({
  email: z.string().trim().toLowerCase().email('login.invalidEmail'),
  fullName: z.string().trim().min(2, 'validation.enterName').max(120),
  role: z.enum(['admin', 'field_user']),
  temporaryPassword: z
    .string()
    .min(12, 'validation.passwordLength')
    .max(72),
});

export async function POST(request: Request) {
  try {
    const actor = await requireRole('admin');
    const body = await parseBody(request, createSchema);

    const created = await createUser({
      organizationId: actor.organizationId,
      actorUserId: actor.id,
      ...body,
    });

    // The password is never echoed back — the admin already has it, and a
    // response body ends up in logs.
    return ok({ id: created.id, email: created.email, role: created.role }, 201);
  } catch (error) {
    return fail(error);
  }
}
