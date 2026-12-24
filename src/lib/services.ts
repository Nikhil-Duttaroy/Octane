import { daysBetween, today as todayInIndia } from './format'
import type { DueService, ServiceSchedule } from './types'

export const SOON_KM = 100
const SOON_DAYS = 7
const DAYS_PER_MONTH = 30.4
/** Only used to compare distances with dates when sorting. */
const TYPICAL_KM_PER_DAY = 30

/** Schedules with how far away each one is, most urgent first. */
export function dueServices(schedules: ServiceSchedule[], odometer: number, today = todayInIndia()): DueService[] {
    return schedules
        .map((schedule): DueService => {
            const { interval_km, interval_months, due_date } = schedule
            const lastDone = schedule.last_service_odo ?? 0
            const kmLeft = interval_km === null ? null : lastDone + interval_km - odometer
            const daysLeft = due_date === null ? null : daysBetween(today, due_date)

            const kmUsed = interval_km === null ? 0 : ((odometer - lastDone) / interval_km) * 100
            const timeUsed = daysLeft === null ? 0 : 100 - (daysLeft / ((interval_months ?? 12) * DAYS_PER_MONTH)) * 100
            const within = (km: number, days: number) => (kmLeft !== null && kmLeft < km) || (daysLeft !== null && daysLeft <= days)
            return {
                ...schedule,
                kmLeft,
                daysLeft,
                status: kmLeft === 0 || within(0, 0) ? 'overdue' : within(SOON_KM, SOON_DAYS) ? 'soon' : 'ok',
                progress: Math.min(100, Math.max(0, kmUsed, timeUsed)),
            }
        })
        .sort((a, b) => urgency(a) - urgency(b))
}

const urgency = ({ kmLeft, daysLeft }: DueService) =>
    Math.min(kmLeft === null ? Infinity : kmLeft / TYPICAL_KM_PER_DAY, daysLeft ?? Infinity)

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`

export function describeDue({ kmLeft, daysLeft }: Pick<DueService, 'kmLeft' | 'daysLeft'>, format: (km: number) => string) {
    if (kmLeft !== null && kmLeft < 0) return `overdue by ${format(-kmLeft)} km`
    if (daysLeft !== null && daysLeft < 0) return `overdue by ${plural(-daysLeft, 'day')}`
    if (kmLeft === 0) return 'due now'
    if (daysLeft === 0) return 'due today'

    const time = daysLeft === null ? null : daysLeft > 60 ? plural(Math.round(daysLeft / DAYS_PER_MONTH), 'month') : plural(daysLeft, 'day')
    return `due in ${[kmLeft === null ? null : `${format(kmLeft)} km`, time].filter(Boolean).join(' or ')}`
}
