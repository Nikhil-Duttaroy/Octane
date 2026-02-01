'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function addFuelLog(formData: FormData) {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const vehicle_id = formData.get('vehicle_id') as string
    const odometer_reading = parseFloat(formData.get('odometer_reading') as string)
    const liters = parseFloat(formData.get('liters') as string)
    const price_per_liter = parseFloat(formData.get('price_per_liter') as string)
    const total_cost = parseFloat(formData.get('total_cost') as string)
    const date = formData.get('date') as string
    const is_full_tank = formData.get('is_full_tank') === 'on'

    // Validation
    if (!vehicle_id || !odometer_reading || !liters || !price_per_liter) {
        return { error: 'Missing required fields' }
    }

    // 1. Insert Log
    const { error: logError } = await supabase.from('logs').insert({
        vehicle_id,
        type: 'FUEL',
        date,
        odometer_reading,
        liters,
        price_per_liter,
        cost: total_cost, // Verify if we use calculated or input
        is_full_tank,
    })

    if (logError) {
        console.error('Error adding fuel log:', logError)
        return { error: 'Failed to add fuel log' }
    }

    // 2. Update Vehicle Current Odometer (if higher)
    // We first fetch current to check
    const { data: vehicle } = await supabase.from('vehicles').select('current_odometer').eq('id', vehicle_id).single()

    if (vehicle && odometer_reading > vehicle.current_odometer) {
        await supabase.from('vehicles').update({ current_odometer: odometer_reading }).eq('id', vehicle_id)
    }

    revalidatePath(`/vehicles/${vehicle_id}`)
    revalidatePath('/')
    return { success: true }
}

export async function getVehicleDetails(id: string) {
    const supabase = await createClient()
    const { data, error } = await supabase.from('vehicles').select('*').eq('id', id).single()
    if (error) return null
    return data
}

export async function getVehicleLogs(id: string) {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('logs')
        .select('*')
        .eq('vehicle_id', id)
        .order('odometer_reading', { ascending: false }) // Newest first

    if (error) return []

    // Calculate Efficiency
    // We need to look at the *previous* log (which is next in this descending list) to get distance
    const enhancedLogs = data.map((log, index) => {
        if (log.type !== 'FUEL') return log

        // Find the next FUEL log (which is chronologically previous)
        const prevLog = data.slice(index + 1).find(l => l.type === 'FUEL')

        let efficiency = 0
        if (prevLog) {
            const distance = log.odometer_reading - prevLog.odometer_reading
            if (distance > 0 && log.liters > 0) {
                efficiency = distance / log.liters
            }
        }

        return { ...log, efficiency }
    })

    return enhancedLogs
}

export async function getVehicleStats(id: string) {
    const logs = await getVehicleLogs(id)
    const fuelLogs = logs.filter((l: any) => l.type === 'FUEL')

    const totalCost = fuelLogs.reduce((acc: number, l: any) => acc + (l.cost || 0), 0)
    const totalLiters = fuelLogs.reduce((acc: number, l: any) => acc + (l.liters || 0), 0)

    // Average Mileage (Total Distance / Total Fuel) - excludes the very first log which has no "distance"
    // Actually simpler: (Max Odo - Min Odo) / (Total Liters - First Fill Liters?)
    // A robust way: Average of all calculated efficiencies
    const efficiencies = fuelLogs.map((l: any) => l.efficiency).filter((e: number) => e > 0)
    const avgMileage = efficiencies.length > 0
        ? efficiencies.reduce((a: number, b: number) => a + b, 0) / efficiencies.length
        : 0

    return {
        totalCost,
        totalLiters,
        avgMileage,
        lastLogDate: logs.length > 0 ? logs[0].date : null,
        lastLogCost: logs.length > 0 ? logs[0].cost : 0
    }
}
