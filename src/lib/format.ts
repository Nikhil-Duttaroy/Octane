const numbers = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

export const formatNumber = (value: number) => numbers.format(value)
export const formatMoney = (value: number) => `₹${numbers.format(value)}`

/** Today's month as YYYY-MM in India, wherever the server happens to run. */
export function currentMonth(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(now)
        .slice(0, 7)
}
