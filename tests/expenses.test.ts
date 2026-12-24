import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { GET as exportCsv } from '@/app/vehicles/[id]/export/route'
import { addExpense, deleteLog, updateLog } from '@/app/logs/actions'
import { summarize } from '@/lib/fuel'
import type { Log } from '@/lib/types'
import { USER, sessionCookie, startFakeSupabase } from './fake-supabase'
import { cookieJar } from './setup'

const entry = (type: Log['type'], odometer_reading: number | null, cost: number): Log => ({
    id: `${type}-${odometer_reading}-${cost}`, vehicle_id: 'bike', type, date: '2026-01-05', odometer_reading, cost, liters: type === 'FUEL' ? 10 : null, price_per_liter: type === 'FUEL' ? 100 : null, is_full_tank: true, missed_fill: false, service_type: null, notes: null,
})

describe('totals', () => {
    test('are split into fuel, service and other expenses', () => {
        const logs = [entry('FUEL', 1500, 1000), entry('SERVICE', 1400, 700), entry('EXPENSE', null, 300)]
        expect(summarize(logs)).toMatchObject({ totalCost: 2000, fuelCost: 1000, serviceCost: 700, expenseCost: 300 })
    })

    test('cost per km covers everything except the first tank, which was burnt before measuring started', () => {
        const logs = [entry('FUEL', 2000, 1000), entry('FUEL', 1500, 900), entry('FUEL', 1000, 800), entry('SERVICE', 1200, 700), entry('EXPENSE', null, 400)]
        expect(summarize(logs).costPerKm).toBe(3) // 900 + 1000 + 700 + 400 over 1,000 km
    })

    test('there is no cost per km until 500 km have been logged', () => {
        expect(summarize([entry('FUEL', 1499, 1000), entry('FUEL', 1000, 800)]).costPerKm).toBeNull()
        expect(summarize([entry('EXPENSE', null, 800)]).costPerKm).toBeNull()
        expect(summarize([]).costPerKm).toBeNull()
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
        vi.spyOn(console, 'error').mockImplementation(() => {})
        supabase.tables.vehicles = [{ id: 'bike', user_id: USER.id, name: 'CB', type: 'Bike', initial_odometer: 1000, current_odometer: 1500 }]
    })
    const form = (fields: Record<string, string | number>) => {
        const data = new FormData()
        for (const [key, value] of Object.entries(fields)) data.set(key, String(value))
        return data
    }

    test('an expense is saved without an odometer reading', async () => {
        expect(await addExpense(form({ vehicle_id: 'bike', service_type: 'Parking', cost: 60, date: '2026-01-05', notes: ' Mall ' }))).toEqual({ success: true })
        expect(supabase.tables.logs[0]).toMatchObject({ type: 'EXPENSE', service_type: 'Parking', cost: 60, date: '2026-01-05', notes: 'Mall' })
        expect(supabase.tables.logs[0].odometer_reading ?? null).toBeNull()
    })

    test.each([
        ['no amount', { cost: '' }],
        ['a zero amount', { cost: 0 }],
        ['a negative amount', { cost: -5 }],
        ['no date', { date: '' }],
        ['no category', { service_type: '' }],
    ])('an expense with %s is rejected', async (_name, change) => {
        const result = await addExpense(form({ vehicle_id: 'bike', service_type: 'Toll', cost: 60, date: '2026-01-05', ...change }))
        expect(result.error).toBeTruthy()
        expect(supabase.tables.logs).toEqual([])
    })

    test('an expense can be edited, still without an odometer reading', async () => {
        supabase.tables.logs = [{ ...entry('EXPENSE', null, 60), id: 'x', service_type: 'Toll' }]
        expect(await updateLog(form({ id: 'x', vehicle_id: 'bike', type: 'EXPENSE', service_type: 'Parking', cost: 80, date: '2026-01-06', notes: '' }))).toEqual({ success: true })
        expect(supabase.tables.logs[0]).toMatchObject({ service_type: 'Parking', cost: 80, date: '2026-01-06', odometer_reading: null })
    })

    test('a service still needs its odometer reading', async () => {
        supabase.tables.logs = [{ ...entry('SERVICE', 1200, 60), id: 's' }]
        expect((await updateLog(form({ id: 's', vehicle_id: 'bike', type: 'SERVICE', service_type: 'Oil', cost: 80, date: '2026-01-06' }))).error).toBeTruthy()
    })

    test('expenses do not disturb the odometer', async () => {
        supabase.tables.logs = [{ ...entry('FUEL', 1500, 900), id: 'f' }, { ...entry('SERVICE', 1200, 60), id: 's' }, { ...entry('EXPENSE', null, 60), id: 'x' }]
        await deleteLog('s', 'bike')
        expect(supabase.tables.vehicles[0].current_odometer).toBe(1500)
    })

    test('expenses are in the export', async () => {
        supabase.tables.logs = [{ ...entry('EXPENSE', null, 60), service_type: 'Toll' }]
        const response = await exportCsv(new Request('http://localhost'), { params: Promise.resolve({ id: 'bike' }) })
        expect(await response.text()).toContain('2026-01-05,Expense,Toll,,,,60,,,,')
    })
})
