import { getVehicleDetails, getVehicleLogs } from '@/app/fuel/actions'
import { toCsv } from '@/lib/csv'
import { today } from '@/lib/format'
import { requireUser } from '@/lib/supabase/auth'
import { createClient } from '@/lib/supabase/server'

const TYPES = { FUEL: 'Fuel', SERVICE: 'Service', EXPENSE: 'Expense', TRIP: 'Trip' }
const HEADINGS = ['Date', 'Type', 'Item', 'Odometer (km)', 'Litres', 'Price per litre', 'Cost', 'Full tank', 'Missed a fill-up before', 'Mileage (km/L)', 'Notes']

const yesNo = (value: boolean | null) => (value ? 'yes' : 'no')

/** Downloads a vehicle's whole history as a spreadsheet file. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params
    await requireUser(await createClient())
    const vehicle = await getVehicleDetails(id)
    if (!vehicle) return new Response('Vehicle not found', { status: 404 })

    const logs = (await getVehicleLogs(id)).sort((a, b) => a.date.localeCompare(b.date) || (a.odometer_reading ?? 0) - (b.odometer_reading ?? 0))
    const rows = logs.map((log) => {
        const isFuel = log.type === 'FUEL'
        return [
            log.date,
            TYPES[log.type],
            log.service_type,
            log.odometer_reading,
            log.liters,
            log.price_per_liter,
            log.cost,
            isFuel ? yesNo(log.is_full_tank) : null,
            isFuel ? yesNo(log.missed_fill) : null,
            log.efficiency === null ? null : Math.round(log.efficiency * 100) / 100,
            log.notes,
        ]
    })

    const name = vehicle.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'vehicle'
    // The leading BOM tells Excel the file is UTF-8.
    return new Response(`\uFEFF${toCsv([HEADINGS, ...rows])}`, {
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="octane-${name}-${today()}.csv"`,
            'Cache-Control': 'no-store',
        },
    })
}
