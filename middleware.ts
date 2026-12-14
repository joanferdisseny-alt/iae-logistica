import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values: Array<{ name: string; value: string; options: CookieOptions }>) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      }
    } }
  );
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub && request.method === "GET") {
    const url = request.nextUrl.clone();
    url.searchParams.delete("_rsc");
    const destination = url.pathname + url.search;
    url.pathname = "/auth/sign-in";
    url.search = "";
    url.searchParams.set("next", destination);
    const login = NextResponse.redirect(url);
    response.cookies.getAll().forEach(cookie => login.cookies.set(cookie));
    return login;
  }
  return response;
}

export const config = {
  matcher: ["/dashboard/:path*"]
};
