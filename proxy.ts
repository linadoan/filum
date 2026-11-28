import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { SOURCE_PATH } from '@/lib/sources';

// Keeps the Supabase session fresh on app routes.
export async function proxy(request: NextRequest) {
  // Short source links keep their clean URL but show the homepage.
  if (SOURCE_PATH.test(request.nextUrl.pathname)) return NextResponse.rewrite(new URL('/', request.url));
  // Fallback: if Supabase sent the visitor to the homepage with a login code, finish the login.
  if (request.nextUrl.pathname === '/') {
    const code = request.nextUrl.searchParams.get('code');
    if (code) {
    const url = request.nextUrl.clone();
    url.pathname = '/auth/callback';
    url.search = `?code=${encodeURIComponent(code)}&next=/onboarding`;
    return NextResponse.redirect(url);
    }
  }
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(toSet) {
          toSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );
  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: ['/', '/insta', '/tiktok', '/whatsapp', '/jodel', '/story', '/bio', '/flyer', '/:slug(flyer-[a-z0-9-]+|r-[a-z0-9-]+)', '/onboarding/:path*', '/account/:path*', '/admin/:path*', '/auth/:path*'],
};
