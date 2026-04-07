import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { rateLimit } from '@/lib/rate-limit'

const DEMO_MODE = process.env.DEMO_MODE === 'true'

const SECURITY_HEADERS = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-DNS-Prefetch-Control': 'off',
  'Content-Security-Policy': [
    "default-src 'self'",
    "script-src 'self' 'unsafe-eval' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: https: blob:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.github.com",
    "frame-ancestors 'none'",
  ].join('; '),
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    response.headers.set(key, value)
  }
  return response
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl

  // ── DEMO MODE bypass ──────────────────────────────────────────
  if (DEMO_MODE) {
    if (pathname.startsWith('/auth')) {
      const url = request.nextUrl.clone()
      url.pathname = '/'
      const res = NextResponse.redirect(url)
      return applySecurityHeaders(res)
    }

    if (request.nextUrl.searchParams.has('org')) {
      const orgId = request.nextUrl.searchParams.get('org')
      const url = request.nextUrl.clone()
      url.searchParams.delete('org')
      const res = NextResponse.redirect(url)
      res.cookies.set('current_org', orgId!, {
        path: '/', sameSite: 'lax', httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
      })
      return applySecurityHeaders(res)
    }

    return applySecurityHeaders(NextResponse.next())
  }

  // ── RATE LIMITING ─────────────────────────────────────────────
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? request.headers.get('x-real-ip')
    ?? 'unknown'

  const isAuthRoute = pathname.startsWith('/auth') || pathname === '/api/auth/callback'
  const isApiRoute = pathname.startsWith('/api/')

  if (isAuthRoute) {
    const limited = await rateLimit(ip, 'auth', 10, 900) // 10 per 15min
    if (limited) {
      return new NextResponse(
        JSON.stringify({ error: 'Too many requests. Please try again later.' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    }
  } else if (isApiRoute) {
    const limited = await rateLimit(ip, 'api', 100, 60) // 100 per min
    if (limited) {
      return new NextResponse(
        JSON.stringify({ error: 'Rate limit exceeded.' }),
        { status: 429, headers: { 'Content-Type': 'application/json' } }
      )
    }
  }

  // ── SUPABASE AUTH ────────────────────────────────────────────
  let response = NextResponse.next({ request: { headers: request.headers } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return request.cookies.get(name)?.value },
        set(name: string, value: string, options: CookieOptions) {
          request.cookies.set({ name, value, ...options })
          response = NextResponse.next({ request: { headers: request.headers } })
          response.cookies.set({ name, value, ...options })
        },
        remove(name: string, options: CookieOptions) {
          request.cookies.set({ name, value: '', ...options })
          response = NextResponse.next({ request: { headers: request.headers } })
          response.cookies.set({ name, value: '', ...options })
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  // ── PROTECTED ROUTES ─────────────────────────────────────────
  const protectedPrefixes = [
    '/dashboard', '/projects', '/scans', '/findings',
    '/reports', '/settings', '/sast', '/dast', '/api-testing',
    '/e2e', '/mobile', '/visual', '/performance',
    '/scheduling', '/integrations', '/audit', '/organizations',
  ]
  const isProtected = protectedPrefixes.some(p => pathname.startsWith(p))

  if (isProtected && !user) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/login'
    url.searchParams.set('redirect', pathname)
    return applySecurityHeaders(NextResponse.redirect(url))
  }

  // Redirect logged-in users away from auth pages
  if (user && (pathname.startsWith('/auth/login') || pathname.startsWith('/auth/signup'))) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    const cookiesToCopy = response.cookies.getAll()
    const res = NextResponse.redirect(url)
    cookiesToCopy.forEach(c => res.cookies.set(c.name, c.value, c))
    return applySecurityHeaders(res)
  }

  // ── ORG CONTEXT SWITCHING ────────────────────────────────────
  if (request.nextUrl.searchParams.has('org')) {
    const orgId = request.nextUrl.searchParams.get('org')
    const url = request.nextUrl.clone()
    url.searchParams.delete('org')
    const cookiesToCopy = response.cookies.getAll()
    const res = NextResponse.redirect(url)
    cookiesToCopy.forEach(c => res.cookies.set(c.name, c.value, c))
    res.cookies.set('current_org', orgId!, {
      path: '/', sameSite: 'lax', httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
    })
    return applySecurityHeaders(res)
  }

  return applySecurityHeaders(response)
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
}
