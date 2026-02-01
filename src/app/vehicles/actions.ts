'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function addVehicle(formData: FormData) {
    const supabase = await createClient()

    const {
        data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
        redirect('/login')
    }

    const name = formData.get('name') as string
    const type = formData.get('type') as string
    const make = formData.get('make') as string
    const model = formData.get('model') as string
    const initial_odometer = parseFloat(formData.get('initial_odometer') as string) || 0

    const { error } = await supabase.from('vehicles').insert({
        user_id: user.id,
        name,
        type,
        make,
        model: model || null,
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

export async function deleteVehicle(vehicleId: string) {
    const supabase = await createClient()

    const { error } = await supabase
        .from('vehicles')
        .delete()
        .eq('id', vehicleId)

    if (error) {
        return { error: 'Failed to delete vehicle' }
    }

    revalidatePath('/')
}

export async function getVehicles() {
    const supabase = await createClient()
    const { data, error } = await supabase
        .from('vehicles')
        .select('*')
        .order('created_at', { ascending: false })

    if (error) {
        console.error(error)
        return []
    }

    return data
}
