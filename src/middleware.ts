import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Refreshes the Supabase session cookie and does the coarse routing:
 * signed out goes to /login, a driver never lands on an admin screen.
 *
 * The role here comes from the JWT's app_metadata, written by the Custom
 * Access Token Hook. This is a redirect, not an authorisation decision — the
 * real check is requirePageRole() inside each page and RLS in the database.
 */

const PUBLIC_PATHS = ['/login', '/auth'];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (toSet) => {
          for (const { name, value } of toSet) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of toSet) response.cookies.set(name, value, options);
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (!user) {
    if (isPublic) return response;
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('next', pathname);
    return NextResponse.redirect(url);
  }

  const metadata = user.app_metadata as { role?: string; deactivated?: boolean } | undefined;
  const role = metadata?.role;

  // A user deactivated mid-session loses their claims on the next token
  // refresh. Sign them out rather than leaving them in a half-authorised state.
  if (metadata?.deactivated) {
    await supabase.auth.signOut();
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('reason', 'deactivated');
    return NextResponse.redirect(url);
  }

  if (isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = role === 'field_user' ? '/field/today' : '/admin/day';
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (pathname === '/') {
    const url = request.nextUrl.clone();
    url.pathname = role === 'field_user' ? '/field/today' : '/admin/day';
    return NextResponse.redirect(url);
  }

  // Only redirect on a claim we actually have. Before the JWT hook is switched
  // on in the Supabase dashboard there is no role claim at all, and treating
  // "absent" as "not an admin" would lock the dispatcher out of their own app
  // with no explanation. requirePageRole() reads the role from the database and
  // makes the real decision either way — this is a shortcut, not the gate.
  if (pathname.startsWith('/admin') && role === 'field_user') {
    const url = request.nextUrl.clone();
    url.pathname = '/field/today';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|webp)$).*)'],
};
