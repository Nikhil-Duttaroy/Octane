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
    const interval_km = number(formData, 'interval_km', 1)
    const last_service_odo = number(formData, 'last_service_odo')

    if (!vehicle_id || !service_type) return { error: 'Enter the service name' }
    if (interval_km === null) return { error: 'The interval must be at least 1 km' }
    if (last_service_odo === null) return { error: 'Enter the odometer when it was last done' }

    const { error } = await supabase.from('service_schedules').insert({
        vehicle_id,
        service_type,
        interval_km,
        last_service_odo,
        last_service_date: text(formData, 'last_service_date') || null,
    })

    if (error) {
        console.error('Error adding service schedule:', error)
        return { error: 'Failed to add service schedule' }
    }

    revalidatePath(`/vehicles/${vehicle_id}`)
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

    if (!id || !vehicle_id || !service_type || !date || odometer_reading === null) {
        return { error: 'Enter a date and odometer' }
    }
    if (cost === null) return { error: 'The cost must be zero or more' }

    const { data: log, error: logError } = await supabase
        .from('logs')
        .insert({ vehicle_id, type: 'SERVICE', date, odometer_reading, service_type, cost })
        .select('id')
        .single()

    if (logError) {
        console.error('Error logging service:', logError)
        return { error: 'Failed to log service history' }
    }

    const { error: updateError } = await supabase
        .from('service_schedules')
        .update({ last_service_odo: odometer_reading, last_service_date: date })
        .eq('id', id)

    if (updateError) {
        console.error('Error updating schedule:', updateError)
        // Undo the log, so trying again doesn't record the service twice.
        await supabase.from('logs').delete().eq('id', log.id)
        return { error: 'Failed to reset the reminder' }
    }

    await syncOdometer(supabase, vehicle_id)
    revalidatePath(`/vehicles/${vehicle_id}`)
    revalidatePath('/')
    return { success: true }
}
