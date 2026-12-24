import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isUnavailable } from './auth'

/** Refreshes the session and sends signed-out visitors to login. */
export async function updateSession(request: NextRequest, timeoutMs = 5000) {
    let supabaseResponse = NextResponse.next({ request })

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll()
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
                    supabaseResponse = NextResponse.next({ request })
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, options)
                    )
                },
            },
        }
    )

    // Refreshes the session if it has expired; Server Components can't do that themselves.
    // The client retries an unreachable server for up to 30 seconds, so stop waiting sooner.
    const result = await Promise.race([
        supabase.auth.getUser(),
        new Promise<null>((resolve) => setTimeout(resolve, timeoutMs, null)),
    ])
    const user = result?.data.user ?? null
    const unavailable = !result || isUnavailable(result.error)

    const { pathname } = request.nextUrl
    if (user || pathname.startsWith('/login') || pathname.startsWith('/auth')) {
        return supabaseResponse
    }

    if (unavailable) {
        // Build a new response so the session cookies stay as they are: you're still
        // signed in once Supabase is back.
        return request.method === 'GET'
            ? NextResponse.rewrite(new URL('/unavailable', request.url), { status: 503 })
            : new NextResponse('Supabase is unavailable', { status: 503 })
    }

    return NextResponse.redirect(new URL('/login', request.url))
}
