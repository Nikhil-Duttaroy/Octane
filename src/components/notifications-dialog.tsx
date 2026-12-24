'use client'

import { Bell, BellOff, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { removeSubscription, saveSubscription, sendTestNotification, type DeviceSubscription } from '@/app/notifications/actions'
import { FormError } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import type { ActionResult } from '@/lib/types'

type State = 'checking' | 'unsupported' | 'install' | 'blocked' | 'off' | 'on'

const EXPLANATIONS: Partial<Record<State, string>> = {
    unsupported: "This browser doesn't support notifications.",
    install: 'On iPhone, tap Share, then Add to Home Screen. Open Octane from there and come back to this screen.',
    blocked: "Notifications are blocked for Octane. Allow them in your phone or browser's settings, then come back.",
}

interface NotificationsDialogProps {
    open: boolean
    onOpenChange: (open: boolean) => void
}

export function NotificationsDialog({ open, onOpenChange }: NotificationsDialogProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Notifications</DialogTitle>
                    <DialogDescription>
                        Get a message on this device a week before a reminder is due, the day before, and when it&apos;s due.
                    </DialogDescription>
                </DialogHeader>
                <NotificationSettings />
            </DialogContent>
        </Dialog>
    )
}

/** Separate from the dialog so every opening checks the browser again. */
function NotificationSettings() {
    const [state, setState] = useState<State>('checking')
    const [busy, setBusy] = useState(false)
    const [message, setMessage] = useState<string | null>(null)
    const [error, setError] = useState<string | null>(null)

    useEffect(() => {
        let closed = false
        currentState()
            .catch((): State => 'unsupported')
            .then((found) => !closed && setState(found))
        return () => {
            closed = true
        }
    }, [])

    async function run(action: () => Promise<void>) {
        setBusy(true)
        setMessage(null)
        setError(null)
        try {
            await action()
        } catch (problem) {
            console.error(problem)
            setError('Something went wrong. Please check your connection and try again.')
        } finally {
            setBusy(false)
        }
    }

    const turnOn = () =>
        run(async () => {
            // Asked first, because iPhones only allow it directly after a tap.
            const permission = await Notification.requestPermission()
            if (permission === 'denied') return setState('blocked')
            if (permission !== 'granted') return setError('Your browser needs permission first. Tap Turn on and choose Allow.')

            const subscription = await Promise.race([subscribe(), new Promise<null>((resolve) => setTimeout(resolve, 30_000, null))])
            if (!subscription) return setError("Your browser's notification service isn't answering. Please try again later.")
            const result = await saveSubscription(toDevice(subscription)).catch((): ActionResult => ({ error: 'Failed to save. Please check your connection and try again.' }))
            if (result.error) {
                await subscription.unsubscribe()
                return setError(result.error)
            }
            setState('on')
        })

    const turnOff = () =>
        run(async () => {
            const subscription = await existingSubscription()
            if (subscription) {
                const result = await removeSubscription(subscription.endpoint)
                if (result.error) return setError(result.error)
                await subscription.unsubscribe()
            }
            setState('off')
        })

    const sendTest = () =>
        run(async () => {
            const subscription = await existingSubscription()
            if (!subscription) return setState('off')
            const result = await sendTestNotification(toDevice(subscription))
            if (result.error) setError(result.error)
            else setMessage('Test sent. It should appear in a few seconds.')
        })

    return (
        <div className="grid gap-4">
            {state === 'checking' && <Loader2 className="mx-auto size-5 animate-spin text-muted-foreground" aria-label="Checking" />}
            {EXPLANATIONS[state] && <p className="rounded-md bg-muted p-3 text-sm">{EXPLANATIONS[state]}</p>}
            {message && <p role="status" className="text-sm text-muted-foreground">{message}</p>}
            <FormError>{error}</FormError>
            {state === 'off' && (
                <Button onClick={turnOn} disabled={busy}>
                    {busy ? <Loader2 className="animate-spin" /> : <Bell />}
                    Turn on
                </Button>
            )}
            {state === 'on' && (
                <div className="grid grid-cols-2 gap-3">
                    <Button variant="outline" onClick={turnOff} disabled={busy}>
                        <BellOff />
                        Turn off
                    </Button>
                    <Button onClick={sendTest} disabled={busy}>
                        {busy ? <Loader2 className="animate-spin" /> : <Bell />}
                        Send a test
                    </Button>
                </div>
            )}
        </div>
    )
}

async function currentState(): Promise<State> {
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
        // iPhones and iPads only offer notifications to apps on the Home Screen.
        const isApple = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
        return isApple ? 'install' : 'unsupported'
    }
    if (Notification.permission === 'denied') return 'blocked'
    const subscription = await existingSubscription()
    if (!subscription) return 'off'
    // Saved again each time, so this never says "on" for a device the server has lost.
    const { error } = await saveSubscription(toDevice(subscription))
    return error ? 'off' : 'on'
}

async function existingSubscription() {
    const registration = await navigator.serviceWorker.getRegistration()
    return (await registration?.pushManager.getSubscription()) ?? null
}

async function subscribe() {
    const applicationServerKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
    if (!applicationServerKey) throw new Error('NEXT_PUBLIC_VAPID_PUBLIC_KEY is not set')

    await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    const registration = await navigator.serviceWorker.ready
    return registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })
}

const toDevice = (subscription: PushSubscription) => subscription.toJSON() as DeviceSubscription
