import { getDefaultRegion, requireRole } from '@/lib/auth';
import { fail, ok, parseBody } from '@/lib/api';
import { createSiteSchema } from '@/lib/validators/sites';
import { createSiteWithAssets } from '@/db/queries/sites';

/**
 * Creating a location. Admin only — a field user reaching this gets a 403 from
 * requireRole before the body is even read, which is the check the field map
 * relies on rather than on having hidden its buttons.
 */
export async function POST(request: Request) {
  try {
    const user = await requireRole('admin');
    const body = await parseBody(request, createSiteSchema);
    const region = await getDefaultRegion(user.organizationId);

    const result = await createSiteWithAssets({
      organizationId: user.organizationId,
      regionId: region.id,
      actorUserId: user.id,
      customer: body.customer,
      site: body.site,
      assets: body.assets,
    });

    return ok(result, 201);
  } catch (error) {
    return fail(error);
  }
}
