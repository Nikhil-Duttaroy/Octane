const numbers = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

export const formatNumber = (value: number) => numbers.format(value)
export const formatMoney = (value: number) => `₹${numbers.format(value)}`

/** Today as YYYY-MM-DD in India, wherever the server happens to run. */
export function today(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export const currentMonth = (now = new Date()): string => today(now).slice(0, 7)

/** Whole days from one YYYY-MM-DD date to another. Negative when `to` is earlier. */
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000)
