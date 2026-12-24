import { daysBetween, formatNumber } from './format'
import { SOON_KM } from './services'
import type { Log, ServiceSchedule } from './types'

/** How a vehicle is being used, as far as its logs show. */
export interface Riding {
    odometer: number
    /** When the odometer was last read. */
    readOn: string | null
    kmPerDay: number | null
}

export interface Notice {
    /** How many days ahead this step warns: a week, a day, or once it's due. */
    stage: 7 | 1 | 0
    text: string
}

const HISTORY_DAYS = 90
/** After this long without a reading, stop assuming the vehicle is still being ridden. */
const MAX_GUESS_DAYS = 30

/** Average distance a day over the last 90 days, or null when there's too little to go on. */
export function kmPerDay(logs: Pick<Log, 'date' | 'odometer_reading'>[], today: string): number | null {
    const readings = logs
        .filter((log) => log.odometer_reading !== null && daysBetween(log.date, today) <= HISTORY_DAYS)
        .sort((a, b) => a.date.localeCompare(b.date))
    if (readings.length < 2) return null

    const [first, last] = [readings[0], readings.at(-1)!]
    const days = daysBetween(first.date, last.date)
    const distance = last.odometer_reading! - first.odometer_reading!
    return days >= 14 && distance > 0 ? distance / days : null
}

function noticeByDate({ service_type, due_date }: ServiceSchedule, today: string): Notice | null {
    if (due_date === null) return null
    const days = daysBetween(today, due_date)
    if (days > 7) return null
    if (days > 1) return { stage: 7, text: `${service_type} due in ${days} days` }
    if (days === 1) return { stage: 1, text: `${service_type} due tomorrow` }
    if (days === 0) return { stage: 0, text: `${service_type} due today` }
    return { stage: 0, text: `${service_type} overdue by ${-days} ${days === -1 ? 'day' : 'days'}` }
}

function noticeByDistance(schedule: ServiceSchedule, riding: Riding, today: string): Notice | null {
    const { service_type, interval_km, last_service_odo } = schedule
    if (interval_km === null) return null

    const kmLeft = (last_service_odo ?? 0) + interval_km - riding.odometer
    if (kmLeft < 0) return { stage: 0, text: `${service_type} overdue by ${formatNumber(-kmLeft)} km` }
    if (kmLeft === 0) return { stage: 0, text: `${service_type} due now` }

    if (riding.kmPerDay === null || riding.readOn === null) {
        return kmLeft < SOON_KM ? { stage: 1, text: `${service_type} due in ${formatNumber(kmLeft)} km` } : null
    }

    const daysSinceReading = Math.min(MAX_GUESS_DAYS, Math.max(0, daysBetween(riding.readOn, today)))
    const days = Math.ceil((kmLeft - riding.kmPerDay * daysSinceReading) / riding.kmPerDay)
    if (days <= 0) return { stage: 0, text: `${service_type} probably due now` }
    if (days === 1) return { stage: 1, text: `${service_type} probably due tomorrow` }
    // A week's warning is just noise for something that comes round every few weeks.
    const comesRoundOften = interval_km / riding.kmPerDay < 30
    return days > 7 || comesRoundOften ? null : { stage: 7, text: `${service_type} probably due in about ${days} days` }
}

/** What to notify about today, or null when nothing is due or it was already sent. */
export function pendingNotice(schedule: ServiceSchedule, riding: Riding, today: string): Notice | null {
    const notices = [noticeByDate(schedule, today), noticeByDistance(schedule, riding, today)].filter((notice) => notice !== null)
    const notice = notices.sort((a, b) => a.stage - b.stage)[0]
    if (!notice) return null

    const { notified_stage, notified_on } = schedule
    if (notified_stage === null || notified_on === null || notice.stage < notified_stage) return notice
    const repeatOverdue = notice.stage === 0 && daysBetween(notified_on, today) >= 7
    return repeatOverdue ? notice : null
}
