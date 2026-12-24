import { vi } from 'vitest'

// Next.js request-scoped APIs don't exist outside a request, so stand in for just those.
export const cookieJar = new Map<string, string>()

vi.mock('next/headers', () => ({
    cookies: async () => ({
        getAll: () => [...cookieJar].map(([name, value]) => ({ name, value })),
        set: (name: string, value: string) => (value ? cookieJar.set(name, value) : cookieJar.delete(name)),
        delete: (name: string) => cookieJar.delete(name),
    }),
}))
vi.mock('next/cache', () => ({ revalidatePath: () => {} }))
vi.mock('next/navigation', () => ({
    redirect: (url: string) => {
        throw new Error(`REDIRECT ${url}`)
    },
}))
