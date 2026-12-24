export interface Vehicle {
    id: string
    name: string
    type: string
    make: string | null
    model: string | null
    initial_odometer: number
    current_odometer: number
}

export interface Log {
    id: string
    vehicle_id: string
    type: 'FUEL' | 'SERVICE' | 'EXPENSE' | 'TRIP'
    date: string
    /** Only expenses can be without one. */
    odometer_reading: number | null
    cost: number | null
    notes: string | null
    liters: number | null
    price_per_liter: number | null
    is_full_tank: boolean | null
    /** At least one fill-up before this one was never logged. */
    missed_fill: boolean
    /** What was done or bought. Null for fuel. */
    service_type: string | null
}

/** km/L since the previous full tank. Null for partial fills and anything that isn't fuel. */
export type LogWithEfficiency = Log & { efficiency: number | null }

export interface ServiceSchedule {
    id: string
    vehicle_id: string
    service_type: string
    /** Repeats after this distance. Null when it only depends on a date. */
    interval_km: number | null
    last_service_odo: number | null
    last_service_date: string | null
    /** The next date it is due. Null when it only depends on distance. */
    due_date: string | null
    /** How long until the date after that. Null when the date doesn't repeat. */
    interval_months: number | null
    /** The last notification sent for this due date: 7, 1 or 0 days ahead. */
    notified_stage: number | null
    notified_on: string | null
}

export interface DueService extends ServiceSchedule {
    kmLeft: number | null
    daysLeft: number | null
    status: 'overdue' | 'soon' | 'ok'
    /** How much of the interval has been used, 0 to 100. */
    progress: number
}

/** Everything a vehicle's card on the dashboard shows. */
export interface VehicleSummary {
    vehicle: Vehicle
    avgMileage: number | null
    monthCost: number
    lastPrice: number | null
    usualGap: number | null
    nextService: DueService | null
}

export interface ActionResult {
    success?: boolean
    error?: string
}
