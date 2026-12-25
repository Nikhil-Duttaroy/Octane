import type { SupabaseClient } from '@supabase/supabase-js'
import { kmPerDay, pendingNotice, type Riding } from './notices'
import type { Log, ServiceSchedule, Vehicle } from './types'

export interface PushTarget {
    endpoint: string
    p256dh: string
    auth: string
}

export interface PushPayload {
    title: string
    body: string
    /** The page that opens when the notification is tapped. */
    url: string
    /** A newer notification with the same tag replaces the older one. */
    tag: string
}

interface Options {
    /** Needs a secret key: this runs without anyone signed in, so it has to see past the row rules. */
    supabase: SupabaseClient
    /** Today as YYYY-MM-DD. */
    date: string
    /** Delivers to one device. 'gone' means the device no longer accepts notifications. */
    send: (to: PushTarget, payload: PushPayload) => Promise<'sent' | 'gone'>
}

/** The daily check: tells each owner's devices about anything newly due. */
export async function sendDueReminders({ supabase, date, send }: Options) {
    const ninetyDaysAgo = new Date(Date.parse(date) - 90 * 86_400_000).toISOString().slice(0, 10)
    const [devices, vehicles, schedules, logs] = await Promise.all([
        supabase.from('push_subscriptions').select('*'),
        supabase.from('vehicles').select('*'),
        supabase.from('service_schedules').select('*'),
        supabase.from('logs').select('vehicle_id, date, odometer_reading').gte('date', ninetyDaysAgo),
    ])
    const loadError = devices.error ?? vehicles.error ?? schedules.error ?? logs.error
    if (loadError) throw new Error(`The daily check could not read the database: ${reason(loadError)}`, { cause: loadError })

    const failures: unknown[] = []
    for (const vehicle of vehicles.data as (Vehicle & { user_id: string })[]) {
        const owned = (devices.data as (PushTarget & { user_id: string })[]).filter((device) => device.user_id === vehicle.user_id)
        const riding = ridingOf(vehicle, (logs.data as Log[]).filter((log) => log.vehicle_id === vehicle.id), date)
        const due = (schedules.data as ServiceSchedule[])
            .filter((schedule) => schedule.vehicle_id === vehicle.id)
            .map((schedule) => ({ id: schedule.id, notice: pendingNotice(schedule, riding, date) }))
            .flatMap(({ id, notice }) => (notice ? [{ id, ...notice }] : []))
            .sort((a, b) => a.stage - b.stage)
        if (due.length === 0 || owned.length === 0) continue

        const payload: PushPayload = {
            title: vehicle.name,
            body: due.map(({ text }) => text).join('\n'),
            url: `/vehicles/${vehicle.id}`,
            tag: `reminders-${vehicle.id}`,
        }
        const outcomes = await Promise.allSettled(owned.map((device) => send(device, payload)))

        let delivered = false
        for (const [i, outcome] of outcomes.entries()) {
            if (outcome.status === 'rejected') failures.push(outcome.reason)
            else if (outcome.value === 'sent') delivered = true
            else await supabase.from('push_subscriptions').delete().eq('endpoint', owned[i].endpoint)
        }
        if (!delivered) continue

        for (const { id, stage } of due) {
            const { error } = await supabase.from('service_schedules').update({ notified_stage: stage, notified_on: date }).eq('id', id)
            if (error) failures.push(error)
        }
    }

    if (failures.length > 0) {
        throw new Error(`${failures.length} notification${failures.length === 1 ? '' : 's'} failed: ${reason(failures[0])}`, { cause: failures[0] })
    }
}

/** Netlify's log only shows an error's own message, not what caused it. */
const reason = (error: unknown) => String((error as { message?: string })?.message ?? error).slice(0, 200)

function ridingOf(vehicle: Vehicle, logs: Log[], date: string): Riding {
    const readings = logs.filter((log) => log.odometer_reading !== null)
    const readOn = readings.reduce<string | null>((latest, log) => (latest === null || log.date > latest ? log.date : latest), null)
    return { odometer: vehicle.current_odometer, readOn, kmPerDay: kmPerDay(readings, date) }
}
