import { createClient } from '@supabase/supabase-js'
import { today } from '../../src/lib/format'
import { sendPush } from '../../src/lib/push'
import { sendDueReminders } from '../../src/lib/send-reminders'

/**
 * Netlify runs this once a day. It sends the reminders that are due, and its database
 * requests also keep the free Supabase project from being paused for inactivity.
 */
export default async function dailyReminders() {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const secretKey = process.env.SUPABASE_SECRET_KEY
    if (!url || !secretKey) throw new Error('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are not set')

    const supabase = createClient(url, secretKey, { auth: { persistSession: false } })
    await sendDueReminders({ supabase, date: today(), send: sendPush })
}

export const config = { schedule: '30 3 * * *' } // 9:00 in India
