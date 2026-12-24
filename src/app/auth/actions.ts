'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { isUnavailable } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

export async function login(formData: FormData) {
    const supabase = await createClient()

    // Type-casting here for convenience
    const data = {
        email: formData.get('email') as string,
    }

    const { error } = await supabase.auth.signInWithOtp({
        email: data.email,
        options: {
            // shouldRedirect: false, // for magic link without auto-redirect if needed
            emailRedirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/auth/callback`,
        },
    })

    if (error) {
        console.error('Error sending magic link:', error)
        const reason =
            error.status === 429
                ? 'Too many emails requested. Please wait a while and try again.'
                : isUnavailable(error)
                    ? "Can't reach the login service right now. Please try again later."
                    : 'Could not send the sign-in email. Please check the address.'
        redirect(`/login?error=${encodeURIComponent(reason)}`)
    }

    revalidatePath('/', 'layout')
    redirect('/login?message=Check email to continue sign in process')
}

export async function signInWithGoogle() {
    const supabase = createClient()
    const instance = await supabase // await the promise

    const { data, error } = await instance.auth.signInWithOAuth({
        provider: 'google',
        options: {
            redirectTo: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/auth/callback`,
        },
    })

    if (error) {
        redirect('/login?error=Could not authenticate user')
    }

    if (data.url) {
        redirect(data.url)
    }
}
