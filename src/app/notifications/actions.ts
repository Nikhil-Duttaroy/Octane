'use server'

import { isPushService, sendPush } from '@/lib/push'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types'

/** The part of the browser's PushSubscription that is needed to reach this device. */
export interface DeviceSubscription {
    endpoint: string
    keys: { p256dh: string; auth: string }
}

export async function saveSubscription({ endpoint, keys }: DeviceSubscription): Promise<ActionResult> {
    const supabase = await createClient()
    const user = await requireUser(supabase)
    if (!isPushService(endpoint) || !keys?.p256dh || !keys?.auth) return { error: "This browser's notifications aren't supported" }

    const { error } = await supabase
        .from('push_subscriptions')
        .upsert({ endpoint, p256dh: keys.p256dh, auth: keys.auth, user_id: user.id }, { onConflict: 'endpoint' })

    if (error) {
        console.error('Error saving push subscription:', error)
        return { error: 'Failed to turn on notifications' }
    }
    return { success: true }
}

export async function removeSubscription(endpoint: string): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const { error } = await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint)
    if (error) {
        console.error('Error removing push subscription:', error)
        return { error: 'Failed to turn off notifications' }
    }
    return { success: true }
}

export async function sendTestNotification(subscription: DeviceSubscription): Promise<ActionResult> {
    // Saving first also repairs a device the server had lost track of.
    const saved = await saveSubscription(subscription)
    if (saved.error) return saved

    try {
        const { endpoint, keys } = subscription
        const outcome = await sendPush({ endpoint, ...keys }, { title: 'Octane', body: 'Notifications are working on this device.', url: '/', tag: 'test' })
        if (outcome === 'sent') return { success: true }
        await removeSubscription(endpoint)
        return { error: 'This device stopped accepting notifications. Turn them off and on again.' }
    } catch (error) {
        console.error('Error sending test notification:', error)
        return { error: 'The test could not be sent. Try again in a minute.' }
    }
}
