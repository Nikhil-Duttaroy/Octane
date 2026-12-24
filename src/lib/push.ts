import { sendNotification } from 'web-push'
import type { PushPayload, PushTarget } from './send-reminders'

/** Who runs this sender, as push services require. Apple rejects localhost here. */
const CONTACT = 'https://octane8.netlify.app'

/** Sends a notification to one device through its browser's push service. Server only. */
export async function sendPush({ endpoint, p256dh, auth }: PushTarget, payload: PushPayload): Promise<'sent' | 'gone'> {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    const privateKey = process.env.VAPID_PRIVATE_KEY
    if (!publicKey || !privateKey) throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY are not set')

    try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(payload), {
            vapidDetails: { subject: CONTACT, publicKey, privateKey },
            TTL: 24 * 60 * 60, // the next daily check takes over after that
            timeout: 10_000,
        })
        return 'sent'
    } catch (error) {
        const status = (error as { statusCode?: number }).statusCode
        if (status === 404 || status === 410) return 'gone'
        throw error
    }
}

const PUSH_SERVICES = ['fcm.googleapis.com', 'push.apple.com', 'push.services.mozilla.com', 'notify.windows.com']

/** Only browsers' own push services, so the server can't be made to call other addresses. */
export function isPushService(endpoint: string): boolean {
    if (!URL.canParse(endpoint)) return false
    const { protocol, hostname } = new URL(endpoint)
    return protocol === 'https:' && PUSH_SERVICES.some((host) => hostname === host || hostname.endsWith(`.${host}`))
}
