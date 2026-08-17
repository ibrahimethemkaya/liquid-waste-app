'use server';

import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '@/db/client';
import { users } from '@/db/schema';
import { createSupabaseServerClient } from '@/lib/supabase/server';

/**
 * Sign-in returns dictionary keys rather than sentences. The screen that shows
 * the message knows which language it is rendering; this action does not, and
 * should not have to.
 */

const schema = z.object({
  email: z.string().trim().toLowerCase().email('login.invalidEmail'),
  password: z.string().min(1, 'login.missingPassword'),
  // FormData.get() returns null for a field the form did not render, not
  // undefined — so this has to accept null, or every sign-in without a `next`
  // parameter fails validation before it reaches Supabase.
  next: z.string().nullish(),
});

export type LoginState = { error: string | null };

export async function signIn(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = schema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
    next: formData.get('next'),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? 'login.checkForm' };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    // Deliberately does not say which half was wrong.
    return { error: 'login.badCredentials' };
  }

  const [row] = await db.select().from(users).where(eq(users.authUserId, data.user.id)).limit(1);

  if (!row || !row.active) {
    await supabase.auth.signOut();
    return { error: 'login.inactive' };
  }

  const target =
    parsed.data.next && parsed.data.next.startsWith('/') && !parsed.data.next.startsWith('//')
      ? parsed.data.next
      : row.role === 'field_user'
        ? '/field/today'
        : '/admin/day';

  redirect(target);
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect('/login');
}
