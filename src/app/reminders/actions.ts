'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function addServiceSchedule(formData: FormData) {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) return { error: 'Unauthorized' }

    const vehicle_id = formData.get('vehicle_id') as string
    const service_type = formData.get('service_type') as string
    const interval_km = parseFloat(formData.get('interval_km') as string)
    const last_service_odo = parseFloat(formData.get('last_service_odo') as string)
    const last_service_date = formData.get('last_service_date') as string

    if (!vehicle_id || !service_type || !interval_km) {
        return { error: 'Missing required fields' }
    }

    const { error } = await supabase.from('service_schedules').insert({
        vehicle_id,
        service_type,
        interval_km,
        last_service_odo: last_service_odo || 0,
        last_service_date: last_service_date || null,
    })

    if (error) {
        console.error('Error adding service schedule:', error)
        return { error: 'Failed to add service schedule' }
    }

    revalidatePath(`/vehicles/${vehicle_id}`)
    return { success: true }
}

export async function deleteServiceSchedule(id: string, vehicleId: string) {
    const supabase = await createClient()

    const { error } = await supabase.from('service_schedules').delete().eq('id', id)

    if (error) {
        return { error: 'Failed to delete' }
    }

    revalidatePath(`/vehicles/${vehicleId}`)
    return { success: true }
}

export async function getServiceSchedules(vehicleId: string) {
    const supabase = await createClient()

    const { data, error } = await supabase
        .from('service_schedules')
        .select('*')
        .eq('vehicle_id', vehicleId)
        .order('created_at', { ascending: false })

    if (error) return []
    return data
}

export async function completeServiceSchedule(id: string, vehicleId: string, currentOdometer: number, serviceType: string) {
    const supabase = await createClient()

    // 1. Log the service in history
    const { error: logError } = await supabase.from('logs').insert({
        vehicle_id: vehicleId,
        type: 'SERVICE',
        odometer_reading: currentOdometer,
        service_type: serviceType,
        notes: 'Service completed via reminder reset'
    })

    if (logError) {
        console.error('Error logging service:', logError)
        return { error: 'Failed to log service history' }
    }

    // 2. Reset the schedule
    const { error: updateError } = await supabase
        .from('service_schedules')
        .update({
            last_service_odo: currentOdometer,
            last_service_date: new Date().toISOString()
        })
        .eq('id', id)

    if (updateError) {
        console.error('Error updating schedule:', updateError)
        return { error: 'Failed to reset schedule' }
    }

    revalidatePath(`/vehicles/${vehicleId}`)
    return { success: true }
}

export async function updateLog(formData: FormData) {
    const supabase = await createClient()

    // Only logged in users
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { error: 'Unauthorized' }

    const id = formData.get('id') as string
    const vehicle_id = formData.get('vehicle_id') as string

    // Fields to potentialy update
    const updates: any = {}

    if (formData.has('odometer_reading')) updates.odometer_reading = parseFloat(formData.get('odometer_reading') as string)
    if (formData.has('cost')) updates.cost = parseFloat(formData.get('cost') as string)
    if (formData.has('liters')) updates.liters = parseFloat(formData.get('liters') as string)
    if (formData.has('price_per_liter')) updates.price_per_liter = parseFloat(formData.get('price_per_liter') as string)
    if (formData.has('service_type')) updates.service_type = formData.get('service_type') as string
    if (formData.has('notes')) updates.notes = formData.get('notes') as string
    if (formData.has('date')) updates.date = formData.get('date') as string

    const { error } = await supabase
        .from('logs')
        .update(updates)
        .eq('id', id)
        .eq('vehicle_id', vehicle_id) // Safety check

    if (error) {
        console.error('Update error:', error)
        return { error: 'Failed to update log' }
    }

    // Side effect: If we updated odometer of the *latest* log, we should update the vehicle's current_odometer.
    if (updates.odometer_reading) {
        // Fetch max odometer for this vehicle to be safe
        const { data: maxOdo } = await supabase.from('logs').select('odometer_reading').eq('vehicle_id', vehicle_id).order('odometer_reading', { ascending: false }).limit(1).single()
        if (maxOdo) {
            await supabase.from('vehicles').update({ current_odometer: maxOdo.odometer_reading }).eq('id', vehicle_id)
        }
    }

    revalidatePath(`/vehicles/${vehicle_id}`)
    return { success: true }
}
