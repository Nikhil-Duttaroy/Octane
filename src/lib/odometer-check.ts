import { formatNumber } from './format'

/** What looks wrong with a new odometer reading, or null when it looks fine. */
export function odometerWarning(reading: number, last: number, usualGap: number | null): string | null {
    const distance = reading - last
    if (distance < 0) return `That's lower than your last reading (${formatNumber(last)} km). Is it right?`

    const limit = usualGap === null ? 1000 : Math.max(usualGap * 3, 500)
    return distance > limit ? `That's ${formatNumber(distance)} km since your last reading. Is it right?` : null
}
