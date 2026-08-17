import 'server-only';

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { authErrorStatus } from '@/lib/auth';

/**
 * Route handler plumbing. Every handler validates with Zod before touching the
 * database and funnels failures through `fail`, so a client never receives a
 * raw database error — those name columns and constraints, which is a map of
 * the schema handed to whoever asked.
 */

export function ok<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(error: unknown) {
  const status = authErrorStatus(error);
  if (status) {
    return NextResponse.json({ error: status === 401 ? 'Not signed in' : 'Forbidden' }, { status });
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json(
      { error: 'Check the form and try again.', issues: error.issues.map((i) => ({ path: i.path, message: i.message })) },
      { status: 422 },
    );
  }

  // Messages thrown by the query layer are written for a person to read and are
  // safe to pass on. Anything else becomes a generic 500.
  if (error instanceof Error && error.name === 'Error') {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  console.error('Unhandled route error:', error);
  return NextResponse.json({ error: 'Something went wrong on our side.' }, { status: 500 });
}

export async function parseBody<S extends z.ZodType>(request: Request, schema: S): Promise<z.infer<S>> {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    throw new z.ZodError([
      { code: 'custom', path: [], message: 'Send a JSON body.', input: undefined },
    ]);
  }
  return schema.parse(json);
}

/** Latitude and longitude, rejected outside the real range so a swapped pair
 *  fails here rather than putting a pin in the ocean. */
export const latSchema = z.number().finite().min(-90).max(90);
export const lngSchema = z.number().finite().min(-180).max(180);
