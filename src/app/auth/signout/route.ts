import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: Request) {
    const supabase = await createClient()
    const { error } = await supabase.auth.signOut({ scope: 'local' })

    if (error) {
        // Supabase couldn't end the session, so at least remove it from this device.
        console.error('Error signing out:', error)
        const cookieStore = await cookies()
        for (const { name } of cookieStore.getAll()) {
            if (name.startsWith('sb-')) cookieStore.delete(name)
        }
    }

    // 303 makes the browser follow the form's POST with a GET.
    return NextResponse.redirect(new URL('/login', request.url), 303)
}
