import type { DueService, ServiceSchedule } from './types'

const SOON_KM = 100

/** Schedules with how far away each one is, most urgent first. */
export function dueServices(schedules: ServiceSchedule[], odometer: number): DueService[] {
    return schedules
        .map((schedule): DueService => {
            const lastDone = schedule.last_service_odo ?? 0
            const kmLeft = lastDone + schedule.interval_km - odometer
            const used = ((odometer - lastDone) / schedule.interval_km) * 100
            return {
                ...schedule,
                kmLeft,
                status: kmLeft <= 0 ? 'overdue' : kmLeft < SOON_KM ? 'soon' : 'ok',
                progress: Math.min(100, Math.max(0, used)),
            }
        })
        .sort((a, b) => a.kmLeft - b.kmLeft)
}

export function describeDue({ kmLeft }: Pick<DueService, 'kmLeft'>, format: (km: number) => string) {
    if (kmLeft < 0) return `overdue by ${format(-kmLeft)} km`
    return kmLeft === 0 ? 'due now' : `due in ${format(kmLeft)} km`
}
