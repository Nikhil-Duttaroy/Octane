'use server'

import { revalidatePath } from 'next/cache'
import { number, text } from '@/lib/form'
import { syncOdometer } from '@/lib/odometer'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult, ServiceSchedule } from '@/lib/types'

export async function addServiceSchedule(formData: FormData): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const vehicle_id = text(formData, 'vehicle_id')
    const service_type = text(formData, 'service_type')
    const byDistance = text(formData, 'interval_km') !== ''
    const interval_km = number(formData, 'interval_km', 1)
    const last_service_odo = number(formData, 'last_service_odo')
    const due_date = text(formData, 'due_date') || null

    if (!vehicle_id || !service_type) return { error: 'Enter what to be reminded about' }
    if (!byDistance && !due_date) return { error: 'Choose a distance or a date' }
    if (byDistance && interval_km === null) return { error: 'The interval must be at least 1 km' }
    if (byDistance && last_service_odo === null) return { error: 'Enter the odometer when it was last done' }

    const { error } = await supabase.from('service_schedules').insert({
        vehicle_id,
        service_type,
        interval_km,
        last_service_odo: byDistance ? last_service_odo : null,
        due_date,
        interval_months: due_date ? number(formData, 'interval_months', 1) : null,
    })

    if (error) {
        console.error('Error adding service schedule:', error)
        return { error: 'Failed to add the reminder' }
    }

    revalidatePath(`/vehicles/${vehicle_id}`)
    revalidatePath('/')
    return { success: true }
}

export async function deleteServiceSchedule(id: string, vehicleId: string): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const { error } = await supabase.from('service_schedules').delete().eq('id', id)

    if (error) {
        console.error('Error deleting service schedule:', error)
        return { error: 'Failed to delete the reminder' }
    }

    revalidatePath(`/vehicles/${vehicleId}`)
    revalidatePath('/')
    return { success: true }
}

export async function getServiceSchedules(vehicleId: string): Promise<ServiceSchedule[]> {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('service_schedules')
        .select('*')
        .eq('vehicle_id', vehicleId)
        .order('created_at', { ascending: false })

    if (error) throw new Error('Failed to load reminders', { cause: error })
    return data
}

export async function completeServiceSchedule(formData: FormData): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const id = text(formData, 'id')
    const vehicle_id = text(formData, 'vehicle_id')
    const service_type = text(formData, 'service_type')
    const date = text(formData, 'date')
    const odometer_reading = number(formData, 'odometer_reading')
    const cost = text(formData, 'cost') === '' ? 0 : number(formData, 'cost')
    const due_date = text(formData, 'next_due_date') || null

    if (!id || !vehicle_id || !service_type || !date) return { error: 'Enter the date' }
    if (cost === null) return { error: 'The cost must be zero or more' }

    const { data: schedule, error: loadError } = await supabase
        .from('service_schedules')
        .select('interval_km')
        .eq('id', id)
        .maybeSingle()
    if (loadError || !schedule) {
        console.error('Error loading schedule:', loadError)
        return { error: 'Failed to load the reminder' }
    }

    // Something that only depends on a date, like insurance, has nothing to do with the odometer.
    const byDistance = schedule.interval_km !== null
    if (byDistance && odometer_reading === null) return { error: 'Enter the odometer reading' }

    const entry = byDistance ? { type: 'SERVICE', odometer_reading } : { type: 'EXPENSE', odometer_reading: null }
    const { data: log, error: logError } = await supabase
        .from('logs')
        .insert({ vehicle_id, date, service_type, cost, ...entry })
        .select('id')
        .single()

    if (logError) {
        console.error('Error logging service:', logError)
        return { error: 'Failed to log service history' }
    }

    const table = supabase.from('service_schedules')
    const { error: updateError } =
        byDistance || due_date
            ? await table
                  .update({
                      last_service_odo: entry.odometer_reading,
                      last_service_date: date,
                      due_date,
                      notified_stage: null,
                      notified_on: null,
                  })
                  .eq('id', id)
            : await table.delete().eq('id', id) // there is no next time

    if (updateError) {
        console.error('Error updating schedule:', updateError)
        // Undo the log, so trying again doesn't record the service twice.
        await supabase.from('logs').delete().eq('id', log.id)
        return { error: 'Failed to reset the reminder' }
    }

    if (byDistance) await syncOdometer(supabase, vehicle_id)
    revalidatePath(`/vehicles/${vehicle_id}`)
    revalidatePath('/')
    return { success: true }
}
