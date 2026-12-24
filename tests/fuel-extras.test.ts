import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'
import { GET as exportCsv } from '@/app/vehicles/[id]/export/route'
import { addFuelLog } from '@/app/fuel/actions'
import { updateLog } from '@/app/logs/actions'
import { toCsv } from '@/lib/csv'
import { measureFuel, usualGap } from '@/lib/fuel'
import { odometerWarning } from '@/lib/odometer-check'
import type { Log } from '@/lib/types'
import { USER, sessionCookie, startFakeSupabase } from './fake-supabase'
import { cookieJar } from './setup'

const fuel = (id: string, odometer_reading: number, liters: number, extra: Partial<Log> = {}): Log => ({
    id, vehicle_id: 'bike', type: 'FUEL', date: '2026-01-05', odometer_reading, liters, price_per_liter: 100, cost: liters * 100, is_full_tank: true, missed_fill: false, service_type: null, notes: null, ...extra,
})
const mileages = (logs: Log[]) => Object.fromEntries(measureFuel(logs).efficiencies)

describe('a missed fill-up', () => {
    test('has no mileage of its own, and measuring starts again from that full tank', () => {
        const logs = [fuel('a', 1000, 8), fuel('b', 1400, 10), fuel('c', 2200, 10, { missed_fill: true }), fuel('d', 2500, 10)]
        expect(mileages(logs)).toEqual({ b: 40, d: 30 })
        expect(measureFuel(logs).average).toBe(35) // 700 km on 20 L; the 800 km gap is left out
    })

    test('marked on a partial fill, waits for the next full tank before measuring again', () => {
        const logs = [fuel('a', 1000, 8), fuel('b', 1800, 3, { missed_fill: true, is_full_tank: false }), fuel('c', 1900, 9), fuel('d', 2200, 10)]
        expect(mileages(logs)).toEqual({ d: 30 })
    })
})

describe('odometer typos', () => {
    test('the usual gap is the middle distance between fill-ups', () => {
        expect(usualGap([fuel('a', 1000, 8), fuel('b', 1300, 8), fuel('c', 1700, 8), fuel('d', 9700, 8)])).toBe(400)
    })

    test('there is no usual gap before the third fill-up', () => {
        expect(usualGap([fuel('a', 1000, 8), fuel('b', 1300, 8)])).toBeNull()
    })

    test.each([
        ['a normal distance', 1500, 400, null],
        ['up to three times the usual', 2400, 400, null],
        ['far more than usual', 12000, 400, /10,800 km/],
        ['a short usual gap still allows a longer ride', 1500, 50, null],
        ['no history yet, plausible', 2100, null, null],
        ['no history yet, an extra digit', 12000, null, /10,800 km/],
        ['lower than the last reading', 120, 400, /lower/i],
    ])('%s', (_name, reading, gap, expected) => {
        const warning = odometerWarning(reading, 1200, gap)
        if (expected) expect(warning).toMatch(expected)
        else expect(warning).toBeNull()
    })
})

describe('CSV', () => {
    test('quotes commas, quotes and line breaks', () => {
        expect(toCsv([['a', 1, null], ['x,y', 'say "hi"', 'two\nlines']])).toBe('a,1,\r\n"x,y","say ""hi""","two\nlines"\r\n')
    })

    test('text that a spreadsheet would run as a formula is made harmless, numbers are left alone', () => {
        expect(toCsv([['=HYPERLINK("x")', '+1', '@a', '-5', -5]])).toBe('"\'=HYPERLINK(""x"")",\'+1,\'@a,\'-5,-5\r\n')
    })
})

describe('with Supabase', () => {
    let supabase: Awaited<ReturnType<typeof startFakeSupabase>>
    beforeAll(async () => {
        supabase = await startFakeSupabase()
        process.env.NEXT_PUBLIC_SUPABASE_URL = supabase.url
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_DEFAULT_KEY = 'test-key'
    })
    afterAll(() => supabase.close())
    beforeEach(() => {
        supabase.reset()
        cookieJar.clear()
        const { name, value } = sessionCookie()
        cookieJar.set(name, value)
        supabase.tables.vehicles = [{ id: 'bike', user_id: USER.id, name: 'CB 350/RS "blue"', type: 'Bike', initial_odometer: 1000, current_odometer: 1000 }]
    })

    const form = (fields: Record<string, string | number>) => {
        const data = new FormData()
        for (const [key, value] of Object.entries(fields)) data.set(key, String(value))
        return data
    }
    const download = (id: string) => exportCsv(new Request(`http://localhost/vehicles/${id}/export`), { params: Promise.resolve({ id }) })

    test('ticking the missed fill-up box is saved, and can be undone by editing', async () => {
        const entry = { vehicle_id: 'bike', date: '2026-01-05', odometer_reading: 1200, liters: 5, price_per_liter: 100 }
        await addFuelLog(form({ ...entry, total_cost: 500, missed_fill: 'on' }))
        expect(supabase.tables.logs[0].missed_fill).toBe(true)
        await updateLog(form({ ...entry, id: supabase.tables.logs[0].id as string, type: 'FUEL', cost: 500 }))
        expect(supabase.tables.logs[0].missed_fill).toBe(false)
    })

    test('the export has every entry, oldest first, with a safe file name', async () => {
        supabase.tables.logs = [{ ...fuel('b', 1400, 10, { date: '2026-02-01', notes: 'Shell, city' }) }, { ...fuel('a', 1000, 8) }, { ...fuel('s', 1200, 0), type: 'SERVICE', service_type: 'Oil', liters: null, price_per_liter: null, cost: 1500, is_full_tank: false, date: '2026-01-20' }]
        const response = await download('bike')
        expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8')
        expect(response.headers.get('content-disposition')).toMatch(/^attachment; filename="octane-cb-350-rs-blue-\d{4}-\d\d-\d\d\.csv"$/)
        const lines = new TextDecoder().decode(await response.arrayBuffer()).trim().split('\r\n')
        expect(lines.slice(1)).toEqual([
            '2026-01-05,Fuel,,1000,8,100,800,yes,no,,',
            '2026-01-20,Service,Oil,1200,,,1500,,,,',
            '2026-02-01,Fuel,,1400,10,100,1000,yes,no,40,"Shell, city"',
        ])
    })

    test('exporting a vehicle that does not exist is a 404', async () => {
        expect((await download('nope')).status).toBe(404)
    })
})
