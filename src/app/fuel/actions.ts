'use server'

import { cache } from 'react'
import { revalidatePath } from 'next/cache'
import { number, text } from '@/lib/form'
import { summarize, withEfficiency } from '@/lib/fuel'
import { syncOdometer } from '@/lib/odometer'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult, Log, Vehicle } from '@/lib/types'

export async function addFuelLog(formData: FormData): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const vehicle_id = text(formData, 'vehicle_id')
    const date = text(formData, 'date')
    const odometer_reading = number(formData, 'odometer_reading')
    const liters = number(formData, 'liters', 0.01)
    const price_per_liter = number(formData, 'price_per_liter', 0.01)
    const cost = number(formData, 'total_cost')

    if (!vehicle_id || !date || odometer_reading === null || liters === null || price_per_liter === null || cost === null) {
        return { error: 'Enter a date, odometer, volume, price and total' }
    }

    const { error } = await supabase.from('logs').insert({
        vehicle_id,
        type: 'FUEL',
        date,
        odometer_reading,
        liters,
        price_per_liter,
        cost,
        is_full_tank: formData.get('is_full_tank') === 'on',
        missed_fill: formData.get('missed_fill') === 'on',
    })

    if (error) {
        console.error('Error adding fuel log:', error)
        return { error: 'Failed to add fuel log' }
    }

    await syncOdometer(supabase, vehicle_id)
    revalidatePath(`/vehicles/${vehicle_id}`)
    revalidatePath('/')
    return { success: true }
}

export async function getVehicleDetails(id: string): Promise<Vehicle | null> {
    const supabase = await createClient()
    const { data, error } = await supabase.from('vehicles').select('*').eq('id', id).maybeSingle()

    if (error?.code === '22P02') return null // the id in the URL isn't a valid uuid
    if (error) throw new Error('Failed to load vehicle', { cause: error })
    return data
}

// Cached per request, because the page needs both the list and the totals.
const loadLogs = cache(async (vehicleId: string): Promise<Log[]> => {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('logs')
        .select('*')
        .eq('vehicle_id', vehicleId)
        .order('odometer_reading', { ascending: false, nullsFirst: false })
        .order('created_at', { ascending: false })

    if (error) throw new Error('Failed to load logs', { cause: error })
    return data
})

export async function getVehicleLogs(id: string) {
    return withEfficiency(await loadLogs(id))
}

export async function getVehicleStats(id: string) {
    return summarize(await loadLogs(id))
}
