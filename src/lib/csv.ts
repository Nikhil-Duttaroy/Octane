type Cell = string | number | null

function cell(value: Cell): string {
    if (value === null) return ''
    if (typeof value === 'number') return String(value)
    // Spreadsheets run text that starts like this as a formula; a leading ' stops that.
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
    return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

export const toCsv = (rows: Cell[][]): string => rows.map((row) => `${row.map(cell).join(',')}\r\n`).join('')
