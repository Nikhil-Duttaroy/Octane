import type { Log, LogWithEfficiency } from './types'

type FuelLog = Log & { type: 'FUEL'; odometer_reading: number }
const isFuel = (log: Log): log is FuelLog => log.type === 'FUEL'

/**
 * Mileage is measured from one full tank to the next: how much fuel was used is only
 * known when the tank is back at the same level. Partial fills in between add their
 * litres to the next full tank. After a missed fill-up the fuel used is unknown, so
 * measuring starts again from the next full tank.
 */
export function measureFuel(logs: Log[]) {
    const efficiencies = new Map<string, number>()
    let lastFull: FuelLog | null = null
    let litersSinceFull = 0
    let distance = 0
    let liters = 0

    const oldestFirst = logs.filter(isFuel).sort((a, b) => a.odometer_reading - b.odometer_reading)

    for (const log of oldestFirst) {
        if (log.missed_fill) {
            lastFull = null
            litersSinceFull = 0
        }
        if (!lastFull) {
            if (log.is_full_tank) lastFull = log
            continue
        }

        litersSinceFull += log.liters ?? 0
        const segment = log.odometer_reading - lastFull.odometer_reading
        if (!log.is_full_tank || segment <= 0 || litersSinceFull <= 0) continue

        efficiencies.set(log.id, segment / litersSinceFull)
        distance += segment
        liters += litersSinceFull
        lastFull = log
        litersSinceFull = 0
    }

    return { efficiencies, average: liters > 0 ? distance / liters : null }
}

/** The middle distance between fill-ups, or null when there are too few to tell. */
export function usualGap(logs: Log[]): number | null {
    const readings = logs
        .filter(isFuel)
        .map((log) => log.odometer_reading)
        .sort((a, b) => a - b)
    const gaps = readings.slice(1).map((reading, i) => reading - readings[i]).sort((a, b) => a - b)
    return gaps.length < 2 ? null : gaps[Math.floor(gaps.length / 2)]
}

export function withEfficiency(logs: Log[]): LogWithEfficiency[] {
    const { efficiencies } = measureFuel(logs)
    return logs.map((log) => ({ ...log, efficiency: efficiencies.get(log.id) ?? null }))
}

const sum = (values: (number | null)[]) => values.reduce<number>((total, value) => total + (value ?? 0), 0)

/**
 * What each logged kilometre cost, or null until there are enough of them. The first tank
 * is left out, because it was filled where the measured distance starts being driven and
 * every later fill replaces what was burnt.
 */
function costPerKm(logs: Log[], fuelLogs: FuelLog[], totalCost: number): number | null {
    const readings = logs.map((log) => log.odometer_reading).filter((reading) => reading !== null)
    const distance = Math.max(...readings) - Math.min(...readings)
    if (readings.length === 0 || distance < 500) return null
    return (totalCost - (fuelLogs.at(-1)?.cost ?? 0)) / distance
}

/** Totals for one vehicle. Expects logs with the highest odometer first. */
export function summarize(logs: Log[]) {
    const fuelLogs = logs.filter(isFuel)
    const costOf = (type: Log['type']) => sum(logs.filter((log) => log.type === type).map((log) => log.cost))
    const totalCost = sum(logs.map((log) => log.cost))
    return {
        totalCost,
        fuelCost: costOf('FUEL'),
        serviceCost: costOf('SERVICE'),
        expenseCost: costOf('EXPENSE'),
        costPerKm: costPerKm(logs, fuelLogs, totalCost),
        totalLiters: sum(fuelLogs.map((log) => log.liters)),
        avgMileage: measureFuel(logs).average,
        lastPrice: fuelLogs[0]?.price_per_liter ?? null,
        usualGap: usualGap(logs),
    }
}

/** What the pump delivered for the amount paid, to the 0.01 L it displays. */
export function litersFor(amount: string, price: string): number | null {
    const liters = Math.round((Number(amount) / Number(price)) * 100) / 100
    return Number.isFinite(liters) && liters > 0 ? liters : null
}

export function spentInMonth(logs: Log[], month: string): number {
    return sum(logs.filter((log) => log.date.startsWith(month)).map((log) => log.cost))
}

/** Mileage of each full tank, oldest first. */
export function mileageTrend(logs: LogWithEfficiency[]) {
    return logs
        .filter((log) => log.efficiency !== null)
        .sort((a, b) => a.odometer_reading! - b.odometer_reading!)
        .map((log) => ({ id: log.id, date: log.date, mileage: log.efficiency! }))
}

/** Logs by calendar month, newest first. */
export function groupByMonth<T extends Log>(logs: T[]) {
    const newestFirst = [...logs].sort(
        (a, b) => b.date.localeCompare(a.date) || (b.odometer_reading ?? 0) - (a.odometer_reading ?? 0)
    )
    const months = new Map<string, T[]>()
    for (const log of newestFirst) {
        const month = log.date.slice(0, 7)
        months.set(month, [...(months.get(month) ?? []), log])
    }
    return [...months].map(([month, logs]) => ({ month, logs, total: sum(logs.map((log) => log.cost)) }))
}

/** Evenly spaced round numbers that cover the values, with at most five of them. */
export function axisTicks(values: number[]): number[] {
    const min = Math.min(...values)
    const max = Math.max(...values)
    let step = 5
    while (Math.ceil(max / step) - Math.floor(min / step) > 4) step *= 2

    let from = Math.floor(min / step)
    let to = Math.ceil(max / step)
    if (from === to) {
        from = Math.max(0, from - 1)
        to += 1
    }
    return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step)
}
