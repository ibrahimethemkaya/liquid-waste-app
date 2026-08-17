import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authErrorStatus } from '@/lib/auth';
import { isUserFacing } from '@/lib/errors';

/**
 * Route handler plumbing. Every handler validates with Zod before touching the
 * database and funnels failures through `fail`, so a client never receives a
 * raw database error — those name columns and constraints, which is a map of
 * the schema handed to whoever asked.
 */

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/**
 * Every error the client is allowed to see leaves here as a dictionary key,
 * never as a sentence — the screen that renders it is the only place that knows
 * which language to write in.
 *
 * `vars` carries the interpolation values alongside the key, so a message like
 * "This site has 3 open stops" survives translation without the server
 * pre-formatting the number into a language it did not choose.
 */
export function fail(error: unknown) {
  const status = authErrorStatus(error);
  if (status) {
    return NextResponse.json(
      { error: status === 401 ? 'errors.notSignedIn' : 'errors.forbidden' },
      { status },
    );
  }

  if (isUserFacing(error)) {
    return NextResponse.json({ error: error.key, vars: error.vars }, { status: 400 });
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json(
      {
        error: 'errors.checkForm',
        issues: error.issues.map((i) => ({ path: i.path, message: i.message })),
      },
      { status: 422 },
    );
  }

  // Anything else is ours, not theirs. A raw database error names columns and
  // constraints, which is a map of the schema handed to whoever asked.
  console.error('Unhandled route error:', error);
  return NextResponse.json({ error: 'errors.generic' }, { status: 500 });
}

export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new z.ZodError([
      { code: 'custom', path: [], message: 'errors.sendJson', input: undefined },
    ]);
  }
  return schema.parse(json);
}

/** Latitude and longitude, rejected outside the real range so a swapped pair
 *  fails here rather than putting a pin in the ocean. */
export const latSchema = z.number().finite().min(-90).max(90);
export const lngSchema = z.number().finite().min(-180).max(180);
