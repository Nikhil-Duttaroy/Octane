'use server'

import { revalidatePath } from 'next/cache'
import { number, text } from '@/lib/form'
import { currentMonth } from '@/lib/format'
import { spentInMonth, summarize } from '@/lib/fuel'
import { dueServices } from '@/lib/services'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'
import type { ActionResult, Log, ServiceSchedule, Vehicle, VehicleSummary } from '@/lib/types'

export async function addVehicle(formData: FormData): Promise<ActionResult> {
    const supabase = await createClient()
    const user = await requireUser(supabase)

    const name = text(formData, 'name')
    const type = text(formData, 'type')
    const initial_odometer = number(formData, 'initial_odometer')

    if (!name || !type || initial_odometer === null) {
        return { error: 'Enter a type, nickname and odometer' }
    }

    const { error } = await supabase.from('vehicles').insert({
        user_id: user.id,
        name,
        type,
        make: text(formData, 'make') || null,
        model: text(formData, 'model') || null,
        initial_odometer,
        current_odometer: initial_odometer,
    })

    if (error) {
        console.error('Error adding vehicle:', error)
        return { error: 'Failed to add vehicle' }
    }

    revalidatePath('/')
    return { success: true }
}

export async function deleteVehicle(vehicleId: string): Promise<ActionResult> {
    const supabase = await createClient()
    await requireUser(supabase)

    const { error } = await supabase.from('vehicles').delete().eq('id', vehicleId)

    if (error) {
        console.error('Error deleting vehicle:', error)
        return { error: 'Failed to delete vehicle' }
    }

    revalidatePath('/')
    return { success: true }
}

export async function getVehicles(): Promise<Vehicle[]> {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false })

    if (error) throw new Error('Failed to load vehicles', { cause: error })
    return data
}

/** Vehicles with the numbers their dashboard cards show. */
export async function getVehicleSummaries(): Promise<VehicleSummary[]> {
    const supabase = await createClient()
    const [vehicles, logs, schedules] = await Promise.all([
        getVehicles(),
        supabase.from('logs').select('*').order('odometer_reading', { ascending: false, nullsFirst: false }),
        supabase.from('service_schedules').select('*'),
    ])

    const error = logs.error ?? schedules.error
    if (error) throw new Error('Failed to load the dashboard', { cause: error })

    const month = currentMonth()
    return vehicles.map((vehicle) => {
        const ownLogs = (logs.data as Log[]).filter((log) => log.vehicle_id === vehicle.id)
        const ownSchedules = (schedules.data as ServiceSchedule[]).filter((s) => s.vehicle_id === vehicle.id)
        const { avgMileage, lastPrice, usualGap } = summarize(ownLogs)
        return {
            vehicle,
            avgMileage,
            lastPrice,
            usualGap,
            monthCost: spentInMonth(ownLogs, month),
            nextService: dueServices(ownSchedules, vehicle.current_odometer)[0] ?? null,
        }
    })
}
