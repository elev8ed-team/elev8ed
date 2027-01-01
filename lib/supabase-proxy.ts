import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const pathname = request.nextUrl.pathname

  // Clear any legacy demo cookie if still present in a user's browser
  const shouldDeleteDemoCookie = request.cookies.has("elev8ed_demo_mode")
  if (shouldDeleteDemoCookie) {
    supabaseResponse.cookies.delete("elev8ed_demo_mode")
  }

  // Define public routes that do not require authentication
  const isAuthRoute =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password")

  const isAuthCallback = pathname.startsWith("/auth")
  const isPublicVerifyRoute = pathname.startsWith("/verify")
  const isDemoRoute = pathname.startsWith("/demo")
  const isPublicRoute =
    pathname === "/" ||
    isAuthRoute ||
    isAuthCallback ||
    isPublicVerifyRoute ||
    isDemoRoute

  // Validate Supabase user session
  let user = null
  try {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll()
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            )
            supabaseResponse = NextResponse.next({
              request,
            })
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    const {
      data: { user: supabaseUser },
    } = await supabase.auth.getUser()
    user = supabaseUser
  } catch (err) {
    console.error("Supabase auth check error:", err)
  }

  // Rule 1: Unauthenticated users accessing protected routes are redirected to /login
  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone()
    const nextPath = `${pathname}${request.nextUrl.search}`
    url.pathname = "/login"
    url.search = `?next=${encodeURIComponent(nextPath)}`
    return NextResponse.redirect(url)
  }

  // Rule 2: Authenticated users visiting auth pages are redirected to /workspace
  if (user && isAuthRoute) {
    const url = request.nextUrl.clone()
    url.pathname = "/workspace"
    url.search = ""
    return NextResponse.redirect(url)
  }

  // Rule 3: Authenticated users visiting the landing page are routed straight to /workspace
  if (user && pathname === "/") {
    const url = request.nextUrl.clone()
    url.pathname = "/workspace"
    url.search = ""
    return NextResponse.redirect(url)
  }

  if (shouldDeleteDemoCookie) {
    supabaseResponse.cookies.delete("elev8ed_demo_mode")
  }

  return supabaseResponse
}
