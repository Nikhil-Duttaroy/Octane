'use server'

import { revalidatePath } from 'next/cache'
import { number, text } from '@/lib/form'
import { syncOdometer } from '@/lib/odometer'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult } from '@/lib/types'

export async function updateLog(formData: FormData): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const id = text(formData, 'id')
    const vehicle_id = text(formData, 'vehicle_id')
    const date = text(formData, 'date')
    const odometer_reading = number(formData, 'odometer_reading')
    const cost = number(formData, 'cost')

    if (!id || !vehicle_id || !date || odometer_reading === null || cost === null) {
        return { error: 'Enter a date, odometer and cost' }
    }

    const updates: Record<string, string | number | boolean | null> = {
        date,
        odometer_reading,
        cost,
        notes: text(formData, 'notes') || null,
    }

    if (formData.get('type') === 'FUEL') {
        const liters = number(formData, 'liters', 0.01)
        const price_per_liter = number(formData, 'price_per_liter', 0.01)
        if (liters === null || price_per_liter === null) return { error: 'Enter the litres and price' }
        Object.assign(updates, {
            liters,
            price_per_liter,
            is_full_tank: formData.get('is_full_tank') === 'on',
            missed_fill: formData.get('missed_fill') === 'on',
        })
    } else {
        const service_type = text(formData, 'service_type')
        if (!service_type) return { error: 'Enter the service type' }
        updates.service_type = service_type
    }

    const { error } = await supabase.from('logs').update(updates).eq('id', id).eq('vehicle_id', vehicle_id)

    if (error) {
        console.error('Error updating log:', error)
        return { error: 'Failed to update log' }
    }

    await syncOdometer(supabase, vehicle_id)
    revalidatePath(`/vehicles/${vehicle_id}`)
    revalidatePath('/')
    return { success: true }
}

export async function deleteLog(id: string, vehicleId: string): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const { error } = await supabase.from('logs').delete().eq('id', id).eq('vehicle_id', vehicleId)

    if (error) {
        console.error('Error deleting log:', error)
        return { error: 'Failed to delete log' }
    }

    await syncOdometer(supabase, vehicleId)
    revalidatePath(`/vehicles/${vehicleId}`)
    revalidatePath('/')
    return { success: true }
}
