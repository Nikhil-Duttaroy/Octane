import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'
import { sessionCookie, startFakeSupabase } from './fake-supabase'

let supabase: Awaited<ReturnType<typeof startFakeSupabase>>

beforeAll(async () => {
    supabase = await startFakeSupabase()
    process.env.NEXT_PUBLIC_SUPABASE_URL = supabase.url
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY = 'test-key'
})
afterAll(() => supabase.close())
beforeEach(() => supabase.reset())

const visit = (path: string, { cookie, method = 'GET' }: { cookie?: ReturnType<typeof sessionCookie>; method?: string } = {}) =>
    updateSession(
        new NextRequest(`http://localhost:3000${path}`, {
            method,
            headers: cookie ? { cookie: `${cookie.name}=${cookie.value}` } : {},
        })
    )

test('a signed-out visitor is sent to login', async () => {
    const response = await visit('/')
    expect(response.headers.get('location')).toBe('http://localhost:3000/login')
})

test('a signed-in visitor gets the page', async () => {
    const response = await visit('/', { cookie: sessionCookie() })
    expect(response.headers.get('x-middleware-next')).toBe('1')
})

describe('when Supabase is paused', () => {
    beforeEach(() => supabase.failWhen(() => 540))

    test('a signed-in visitor sees the unavailable page, not login', async () => {
        const response = await visit('/vehicles/1', { cookie: sessionCookie() })
        expect(response.status).toBe(503)
        expect(response.headers.get('location')).toBeNull()
        expect(response.headers.get('x-middleware-rewrite')).toBe('http://localhost:3000/unavailable')
    })

    test('an expired session is kept, so you are still signed in when it comes back', async () => {
        const response = await visit('/', { cookie: sessionCookie(1_700_000_000) })
        expect(response.status).toBe(503)
        expect(response.headers.get('set-cookie')).toBeNull()
    })

    test('saving a form gets a plain 503 rather than another page', async () => {
        const response = await visit('/vehicles/1', { cookie: sessionCookie(), method: 'POST' })
        expect(response.status).toBe(503)
        expect(response.headers.get('x-middleware-rewrite')).toBeNull()
    })

    test('an unreachable server gives up quickly instead of retrying for half a minute', async () => {
        const url = process.env.NEXT_PUBLIC_SUPABASE_URL
        process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:1' // nothing listens here
        const cookie = sessionCookie(1_700_000_000)
        const request = new NextRequest('http://localhost:3000/', { headers: { cookie: `${cookie.name}=${cookie.value}` } })
        const response = await updateSession(request, 300).finally(() => (process.env.NEXT_PUBLIC_SUPABASE_URL = url))
        expect(response.status).toBe(503)
    })

    test('signing out still works', async () => {
        const response = await visit('/auth/signout', { cookie: sessionCookie(), method: 'POST' })
        expect(response.headers.get('x-middleware-next')).toBe('1')
    })
})
