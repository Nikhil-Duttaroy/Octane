import type { SupabaseClient, User } from '@supabase/supabase-js'
import { redirect } from 'next/navigation'

/**
 * Tells "Supabase can't be reached" apart from "not signed in". A paused project answers
 * 540 with an HTML page, which the client reports as an error without a status.
 */
export function isUnavailable(error: { status?: number } | null): boolean {
    if (!error) return false
    return !error.status || error.status === 429 || error.status >= 500
}

/** The signed-in user. Goes to login if there isn't one, and throws if Supabase is down. */
export async function requireUser(supabase: SupabaseClient): Promise<User> {
    const { data, error } = await supabase.auth.getUser()
    if (data.user) return data.user
    if (isUnavailable(error)) throw new Error('Supabase is unavailable', { cause: error })
    redirect('/login')
}
