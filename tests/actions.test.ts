import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { login } from '@/app/auth/actions'
import { GET as authCallback } from '@/app/auth/callback/route'
import { POST as signOut } from '@/app/auth/signout/route'
import { addFuelLog, getVehicleDetails, getVehicleLogs, getVehicleStats } from '@/app/fuel/actions'
import { deleteLog, updateLog } from '@/app/logs/actions'
import { addServiceSchedule, completeServiceSchedule, getServiceSchedules } from '@/app/reminders/actions'
import { getVehicles, getVehicleSummaries } from '@/app/vehicles/actions'
import { USER, sessionCookie, startFakeSupabase } from './fake-supabase'
import { cookieJar } from './setup'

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
    supabase.tables.vehicles = [
        { id: 'bike', user_id: USER.id, name: 'Duke', type: 'Bike', make: 'KTM', model: '390', initial_odometer: 1000, current_odometer: 1000, created_at: '2026-01-01' },
    ]
    vi.spyOn(console, 'error').mockImplementation(() => {})
})

const form = (fields: Record<string, string | number>) => {
    const data = new FormData()
    for (const [key, value] of Object.entries(fields)) data.set(key, String(value))
    return data
}

const fuel = (id: string, odometer_reading: number, liters: number, is_full_tank: boolean, cost = liters * 100) => ({
    id, vehicle_id: 'bike', type: 'FUEL', date: '2026-01-01', odometer_reading, liters, price_per_liter: 100, cost, is_full_tank, service_type: null, notes: null, created_at: '2026-01-01',
})
const service = (id: string, odometer_reading: number, cost: number) => ({
    id, vehicle_id: 'bike', type: 'SERVICE', date: '2026-01-01', odometer_reading, liters: null, price_per_liter: null, cost, is_full_tank: false, service_type: 'Oil', notes: null, created_at: '2026-01-01',
})
const odometer = () => supabase.tables.vehicles[0].current_odometer

describe('mileage', () => {
    const mileages = async () => Object.fromEntries((await getVehicleLogs('bike')).map((l) => [l.id, l.efficiency]))

    test('a partial fill has no mileage and its litres count towards the next full tank', async () => {
        supabase.tables.logs = [fuel('a', 1000, 8, true), fuel('b', 1050, 1, false), fuel('c', 1400, 9, true)]
        expect(await mileages()).toEqual({ a: null, b: null, c: 40 }) // 400 km on 10 L
    })

    test('several partial fills in a row are all counted', async () => {
        supabase.tables.logs = [fuel('a', 1000, 8, true), fuel('b', 1100, 2, false), fuel('c', 1200, 3, false), fuel('d', 1500, 5, true)]
        expect((await mileages()).d).toBe(50) // 500 km on 10 L
    })

    test('fuel added before the first full tank is ignored', async () => {
        supabase.tables.logs = [fuel('a', 1000, 3, false), fuel('b', 1100, 8, true), fuel('c', 1300, 5, true)]
        expect(await mileages()).toEqual({ a: null, b: null, c: 40 }) // 200 km on 5 L
    })

    test('services in between do not affect it', async () => {
        supabase.tables.logs = [fuel('a', 1000, 8, true), service('s', 1200, 500), fuel('b', 1300, 10, true)]
        expect((await mileages()).b).toBe(30)
    })

    test('the average is total distance over total fuel, not an average of averages', async () => {
        supabase.tables.logs = [fuel('a', 1000, 8, true), fuel('b', 1100, 1, true), fuel('c', 1400, 9, true)]
        expect((await getVehicleStats('bike')).avgMileage).toBe(40) // 400 km on 10 L; the two tanks alone average 66.7
    })

    test('there is no average until there are two full tanks', async () => {
        supabase.tables.logs = [fuel('a', 1000, 8, true), fuel('b', 1100, 3, false)]
        expect((await getVehicleStats('bike')).avgMileage).toBeNull()
    })
})

test('total spent includes services', async () => {
    supabase.tables.logs = [fuel('a', 1000, 8, true, 800), service('s', 1100, 1500)]
    expect(await getVehicleStats('bike')).toMatchObject({ totalCost: 2300, fuelCost: 800, totalLiters: 8 })
})

test('the dashboard summary keeps each vehicle\'s numbers separate', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-10T06:00:00Z'), toFake: ['Date'] })
    supabase.tables.vehicles.push({ ...supabase.tables.vehicles[0], id: 'car', name: 'Swift', type: 'Car', current_odometer: 50000, created_at: '2026-01-02' })
    supabase.tables.vehicles[0].current_odometer = 1400
    supabase.tables.logs = [
        fuel('a', 1000, 8, true),
        { ...fuel('b', 1400, 10, true, 1050), date: '2026-12-02', price_per_liter: 105 },
        { ...service('s', 1400, 250), date: '2026-12-03' },
        { ...fuel('x', 50000, 30, true, 3000), vehicle_id: 'car', date: '2026-12-01' },
    ]
    supabase.tables.service_schedules = [
        { id: 'oil', vehicle_id: 'bike', service_type: 'Oil', interval_km: 3000, last_service_odo: 1000, last_service_date: null, due_date: null, interval_months: null, created_at: '2026-01-01' },
        { id: 'chain', vehicle_id: 'bike', service_type: 'Chain', interval_km: 300, last_service_odo: 1000, last_service_date: null, due_date: null, interval_months: null, created_at: '2026-01-01' },
    ]

    const summaries = await getVehicleSummaries()
    vi.useRealTimers()

    expect(Object.fromEntries(summaries.map((s) => [s.vehicle.id, s]))).toMatchObject({
        bike: { avgMileage: 40, monthCost: 1300, lastPrice: 105, nextService: { service_type: 'Chain', kmLeft: -100 } },
        car: { avgMileage: null, monthCost: 3000, lastPrice: 100, nextService: null },
    })
})

describe('changing logs', () => {
    test('correcting a log lowers the odometer to the highest remaining reading', async () => {
        supabase.tables.logs = [fuel('a', 1200, 8, true), fuel('typo', 13000, 8, true)]
        supabase.tables.vehicles[0].current_odometer = 13000
        await updateLog(form({ id: 'typo', vehicle_id: 'bike', type: 'FUEL', date: '2026-01-05', odometer_reading: 1300, liters: 8, price_per_liter: 100, cost: 800, notes: '' }))
        expect(odometer()).toBe(1300)
    })

    test('unticking full tank while editing is saved', async () => {
        supabase.tables.logs = [fuel('a', 1200, 8, true)]
        await updateLog(form({ id: 'a', vehicle_id: 'bike', type: 'FUEL', date: '2026-01-05', odometer_reading: 1200, liters: 8, price_per_liter: 100, cost: 800, notes: '' }))
        expect(supabase.tables.logs[0]).toMatchObject({ is_full_tank: false, date: '2026-01-05' })
    })

    test('an edit with an unusable number is rejected and nothing is saved', async () => {
        supabase.tables.logs = [fuel('a', 1200, 8, true)]
        const result = await updateLog(form({ id: 'a', vehicle_id: 'bike', type: 'FUEL', date: '2026-01-05', odometer_reading: '', liters: 9, price_per_liter: 100, cost: 900, notes: '' }))
        expect(result.error).toBeTruthy()
        expect(supabase.tables.logs[0].liters).toBe(8)
    })

    test('deleting the highest log rolls the odometer back', async () => {
        supabase.tables.logs = [fuel('a', 1200, 8, true), fuel('b', 1300, 8, true)]
        supabase.tables.vehicles[0].current_odometer = 1300
        expect(await deleteLog('b', 'bike')).toEqual({ success: true })
        expect(supabase.tables.logs.map((l) => l.id)).toEqual(['a'])
        expect(odometer()).toBe(1200)
    })

    test('deleting the only log returns the odometer to its starting value', async () => {
        supabase.tables.logs = [fuel('a', 1200, 8, true)]
        supabase.tables.vehicles[0].current_odometer = 1200
        await deleteLog('a', 'bike')
        expect(odometer()).toBe(1000)
    })

    test('a negative amount is rejected when adding fuel', async () => {
        const result = await addFuelLog(form({ vehicle_id: 'bike', date: '2026-01-05', odometer_reading: 1200, liters: -5, price_per_liter: 100, total_cost: 500 }))
        expect(result.error).toBeTruthy()
        expect(supabase.tables.logs).toEqual([])
    })
})

describe('completing a service', () => {
    const done = { id: 'oil', vehicle_id: 'bike', service_type: 'Oil', date: '2026-02-03', odometer_reading: 1250, cost: 1500 }
    beforeEach(() => {
        supabase.tables.service_schedules = [{ id: 'oil', vehicle_id: 'bike', service_type: 'Oil', interval_km: 3000, last_service_odo: 0, last_service_date: null, created_at: '2026-01-01' }]
    })

    test('records what it cost, resets the reminder and moves the odometer', async () => {
        expect(await completeServiceSchedule(form(done))).toEqual({ success: true })
        expect(supabase.tables.logs[0]).toMatchObject({ type: 'SERVICE', service_type: 'Oil', cost: 1500, date: '2026-02-03', odometer_reading: 1250 })
        expect(supabase.tables.service_schedules[0]).toMatchObject({ last_service_odo: 1250, last_service_date: '2026-02-03' })
        expect(odometer()).toBe(1250)
    })

    test('a blank cost is saved as zero', async () => {
        await completeServiceSchedule(form({ ...done, cost: '' }))
        expect(supabase.tables.logs[0].cost).toBe(0)
    })

    test('leaves no history entry behind when the reminder cannot be reset', async () => {
        supabase.failWhen((method, path) => (method === 'PATCH' && path.endsWith('service_schedules') ? 500 : undefined))
        expect((await completeServiceSchedule(form(done))).error).toBeTruthy()
        expect(supabase.tables.logs).toEqual([])
    })
})

test('a reminder with a zero interval is rejected with a reason', async () => {
    const result = await addServiceSchedule(form({ vehicle_id: 'bike', service_type: 'Oil', interval_km: 0, last_service_odo: 1000 }))
    expect(result.error).toMatch(/interval/i)
})

describe('when Supabase is down', () => {
    test.each([
        ['vehicles', () => getVehicles()],
        ['one vehicle', () => getVehicleDetails('bike')],
        ['logs', () => getVehicleLogs('bike')],
        ['reminders', () => getServiceSchedules('bike')],
    ])('loading %s fails loudly instead of looking empty', async (_name, load) => {
        supabase.failWhen((_method, path) => (path.startsWith('/rest/') ? 540 : undefined))
        await expect(load()).rejects.toThrow()
    })

    test('a vehicle that does not exist is still reported as missing', async () => {
        expect(await getVehicleDetails('nope')).toBeNull()
    })

    test('saving reports an error instead of sending a signed-in user to login', async () => {
        supabase.failWhen(() => 540)
        const saving = addFuelLog(form({ vehicle_id: 'bike', date: '2026-01-05', odometer_reading: 1200, liters: 5, price_per_liter: 100, total_cost: 500 }))
        await expect(saving).rejects.not.toThrow(/REDIRECT/)
    })
})

describe('sign out', () => {
    const request = () => new Request('http://localhost:3000/auth/signout', { method: 'POST' })

    test('clears the session and goes to login', async () => {
        const response = await signOut(request())
        expect(response.status).toBe(303)
        expect(response.headers.get('location')).toBe('http://localhost:3000/login')
        expect([...cookieJar.keys()]).toEqual([])
    })

    test('still signs out on this device when Supabase is down', async () => {
        supabase.failWhen(() => 540)
        await signOut(request())
        expect([...cookieJar.keys()]).toEqual([])
    })
})

describe('signing in', () => {
    beforeEach(() => cookieJar.clear())
    const destination = async (promise: Promise<unknown>) => decodeURIComponent(await promise.then(() => '', (e: Error) => e.message))

    test('says the service is down rather than blaming the user', async () => {
        supabase.failWhen(() => 540)
        expect(await destination(login(form({ email: 'rider@example.com' })))).toMatch(/error=.*reach/i)
    })

    test('a requested link says to check your email', async () => {
        expect(await destination(login(form({ email: 'rider@example.com' })))).toMatch(/message=.*email/i)
    })

    test('the link cannot send you to another site', async () => {
        const verifier = Buffer.from(JSON.stringify('verifier')).toString('base64url')
        cookieJar.set('sb-127-auth-token-code-verifier', `base64-${verifier}`)
        const response = await authCallback(new Request('http://localhost:3000/auth/callback?code=abc&next=@evil.example'))
        expect(new URL(response.headers.get('location')!).host).toBe('localhost:3000')
        expect(cookieJar.has('sb-127-auth-token')).toBe(true)
    })
})
