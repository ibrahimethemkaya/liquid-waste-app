'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { LOCALE_COOKIE, isLocale, type Locale } from './config';

/**
 * Switching language. A cookie plus a full revalidate — every string on the
 * page is rendered on the server, so the whole tree has to re-render for the
 * switch to be complete rather than half-translated.
 */
export async function setLocale(next: Locale) {
  if (!isLocale(next)) return;

  (await cookies()).set(LOCALE_COOKIE, next, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    httpOnly: false, // Read by nothing sensitive; a display preference, not a credential.
  });

  revalidatePath('/', 'layout');
}
