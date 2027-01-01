import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

function getRedirectOrigin(request: Request): string {
  const { origin } = new URL(request.url)
  const forwardedHost = request.headers.get('x-forwarded-host')
  if (process.env.NODE_ENV !== 'development' && forwardedHost) {
    return `https://${forwardedHost}`
  }
  return origin
}

export async function POST(request: Request) {
  const cookieStore = await cookies()
  const redirectOrigin = getRedirectOrigin(request)
  const response = NextResponse.redirect(`${redirectOrigin}/login`, { status: 303 })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // Destroy the session on the server and wipe auth cookies on the redirect response
  await supabase.auth.signOut()
  response.cookies.delete('elev8ed_demo_mode')

  return response
}

// Guard against accidental GET prefetches/crawlers logging users out
export async function GET(request: Request) {
  const redirectOrigin = getRedirectOrigin(request)
  return NextResponse.redirect(`${redirectOrigin}/workspace`, { status: 303 })
}
