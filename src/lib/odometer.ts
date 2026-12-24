import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Sets the vehicle's odometer to its highest known reading. Recalculated from scratch
 * each time, so fixing or deleting a wrong log also fixes the odometer.
 */
export async function syncOdometer(supabase: SupabaseClient, vehicleId: string) {
    const [vehicle, highest] = await Promise.all([
        supabase.from('vehicles').select('initial_odometer').eq('id', vehicleId).single(),
        supabase
            .from('logs')
            .select('odometer_reading')
            .eq('vehicle_id', vehicleId)
            .order('odometer_reading', { ascending: false, nullsFirst: false })
            .limit(1)
            .maybeSingle(),
    ])

    let error = vehicle.error ?? highest.error
    if (!error) {
        const current_odometer = Math.max(vehicle.data?.initial_odometer ?? 0, highest.data?.odometer_reading ?? 0)
        ;({ error } = await supabase.from('vehicles').update({ current_odometer }).eq('id', vehicleId))
    }

    // The log itself is already saved, and the next change recalculates this.
    if (error) console.error('Error updating odometer:', error)
}
