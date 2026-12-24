export function text(formData: FormData, key: string): string {
    const value = formData.get(key)
    return typeof value === 'string' ? value.trim() : ''
}

/** A number of at least `min`, or null when the field is blank, not a number or too small. */
export function number(formData: FormData, key: string, min = 0): number | null {
    const raw = text(formData, key)
    const value = Number(raw)
    return raw !== '' && Number.isFinite(value) && value >= min ? value : null
}
