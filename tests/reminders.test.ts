import { createClient } from '@supabase/supabase-js'
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest'
import { saveSubscription } from '@/app/notifications/actions'
import { addServiceSchedule, completeServiceSchedule } from '@/app/reminders/actions'
import { kmPerDay, pendingNotice } from '@/lib/notices'
import { sendDueReminders, type PushPayload } from '@/lib/send-reminders'
import { describeDue, dueServices } from '@/lib/services'
import type { Log, ServiceSchedule } from '@/lib/types'
import { USER, sessionCookie, startFakeSupabase } from './fake-supabase'
import { cookieJar } from './setup'

const TODAY = '2026-12-24'
const schedule = (change: Partial<ServiceSchedule>): ServiceSchedule => ({
    id: 'r', vehicle_id: 'bike', service_type: 'Oil', interval_km: null, last_service_odo: null, last_service_date: null, interval_months: null, due_date: null, notified_stage: null, notified_on: null, ...change,
})
const describeOne = (change: Partial<ServiceSchedule>, odometer = 1000) => {
    const [due] = dueServices([schedule(change)], odometer, TODAY)
    return [describeDue(due, String), due.status]
}

describe('what is due in the app', () => {
    test.each([
        ['2026-12-31', 'due in 7 days', 'soon'],
        ['2027-01-01', 'due in 8 days', 'ok'],
        ['2026-12-25', 'due in 1 day', 'soon'],
        ['2026-12-24', 'due today', 'overdue'],
        ['2026-12-23', 'overdue by 1 day', 'overdue'],
        ['2027-06-24', 'due in 6 months', 'ok'],
    ])('a reminder for %s is "%s"', (due_date, text, status) => {
        expect(describeOne({ due_date })).toEqual([text, status])
    })

    test('with a distance and a date, whichever comes first counts', () => {
        const both = { interval_km: 5000, last_service_odo: 1000 }
        expect(describeOne({ ...both, due_date: '2027-01-20' }, 2000)).toEqual(['due in 4000 km or 27 days', 'ok'])
        expect(describeOne({ ...both, due_date: '2026-12-20' }, 2000)).toEqual(['overdue by 4 days', 'overdue'])
        expect(describeOne({ ...both, due_date: '2027-01-20' }, 6100)).toEqual(['overdue by 100 km', 'overdue'])
    })

    test('distance and date reminders are sorted together by urgency', () => {
        const all = [schedule({ id: 'far', due_date: '2027-06-01' }), schedule({ id: 'km', interval_km: 300, last_service_odo: 1000 }), schedule({ id: 'near', due_date: '2026-12-26' })]
        expect(dueServices(all, 1000, TODAY).map((s) => s.id)).toEqual(['near', 'km', 'far'])
    })
})

describe('usual riding', () => {
    const log = (date: string, odometer_reading: number | null) => ({ date, odometer_reading }) as Log

    test('is measured over the readings of the last 90 days', () => {
        expect(kmPerDay([log('2026-12-20', 2000), log('2026-11-30', 1400), log('2026-12-10', null), log('2026-01-01', 10)], TODAY)).toBe(30)
    })

    test('is unknown with less than two weeks of readings', () => {
        expect(kmPerDay([log('2026-12-20', 2000), log('2026-12-10', 1400)], TODAY)).toBeNull()
        expect(kmPerDay([], TODAY)).toBeNull()
    })
})

describe('when to notify', () => {
    const riding = { odometer: 1000, readOn: TODAY, kmPerDay: 20 }
    const notice = (change: Partial<ServiceSchedule>, more = {}) => pendingNotice(schedule(change), { ...riding, ...more }, TODAY)

    test.each([
        ['2027-01-01', null],
        ['2026-12-31', { stage: 7, text: 'Oil due in 7 days' }],
        ['2026-12-28', { stage: 7, text: 'Oil due in 4 days' }],
        ['2026-12-25', { stage: 1, text: 'Oil due tomorrow' }],
        ['2026-12-24', { stage: 0, text: 'Oil due today' }],
        ['2026-12-21', { stage: 0, text: 'Oil overdue by 3 days' }],
    ])('something due on %s gives %j', (due_date, expected) => {
        expect(notice({ due_date })).toEqual(expected)
    })

    test('each step is only sent once', () => {
        expect(notice({ due_date: '2026-12-28', notified_stage: 7, notified_on: '2026-12-21' })).toBeNull()
        expect(notice({ due_date: '2026-12-25', notified_stage: 7, notified_on: '2026-12-18' })).toMatchObject({ stage: 1 })
        expect(notice({ due_date: '2026-12-25', notified_stage: 1, notified_on: '2026-12-24' })).toBeNull()
    })

    test('something overdue is repeated once a week', () => {
        expect(notice({ due_date: '2026-12-18', notified_stage: 0, notified_on: '2026-12-18' })).toBeNull()
        expect(notice({ due_date: '2026-12-17', notified_stage: 0, notified_on: '2026-12-17' })).toMatchObject({ text: 'Oil overdue by 7 days' })
    })

    test('distance reminders use the usual riding to guess when they are due', () => {
        const oil = { interval_km: 3000, last_service_odo: -1900 } // 100 km left at 20 km a day
        expect(notice(oil)).toEqual({ stage: 7, text: 'Oil probably due in about 5 days' })
        expect(notice(oil, { readOn: '2026-12-20' })).toEqual({ stage: 1, text: 'Oil probably due tomorrow' })
        expect(notice(oil, { readOn: '2026-12-15' })).toEqual({ stage: 0, text: 'Oil probably due now' })
        expect(notice(oil, { odometer: 1140 })).toEqual({ stage: 0, text: 'Oil overdue by 40 km' })
    })

    test('short intervals such as chain lube skip the week-ahead notice', () => {
        const chain = { interval_km: 500, last_service_odo: 600 } // every 25 days, 100 km left
        expect(notice(chain)).toBeNull()
        expect(notice(chain, { odometer: 1090 })).toMatchObject({ stage: 1 })
    })

    test('a bike that has stood for months is not assumed to have kept riding', () => {
        expect(notice({ interval_km: 3000, last_service_odo: 0 }, { readOn: '2026-08-01' })).toBeNull() // 2,000 km left
    })

    test('without a riding history only the recorded odometer counts', () => {
        const chain = { interval_km: 500, last_service_odo: 600 }
        expect(notice(chain, { kmPerDay: null })).toBeNull()
        expect(notice(chain, { kmPerDay: null, odometer: 1050 })).toEqual({ stage: 1, text: 'Oil due in 50 km' })
        expect(notice(chain, { kmPerDay: null, odometer: 1100 })).toEqual({ stage: 0, text: 'Oil due now' })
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
        supabase.tables.vehicles = [
            { id: 'bike', user_id: USER.id, name: 'CB350RS', type: 'Bike', initial_odometer: 1000, current_odometer: 1500 },
            { id: 'other', user_id: 'someone-else', name: 'Their car', type: 'Car', initial_odometer: 0, current_odometer: 0 },
        ]
    })
    const form = (fields: Record<string, string | number>) => {
        const data = new FormData()
        for (const [key, value] of Object.entries(fields)) data.set(key, String(value))
        return data
    }

    describe('adding a reminder', () => {
        const base = { vehicle_id: 'bike', service_type: 'Insurance' }

        test('by date needs no distance', async () => {
            expect(await addServiceSchedule(form({ ...base, due_date: '2027-03-01', interval_months: 12 }))).toEqual({ success: true })
            expect(supabase.tables.service_schedules[0]).toMatchObject({ due_date: '2027-03-01', interval_months: 12, interval_km: null, last_service_odo: null })
        })

        test('by distance and date keeps both', async () => {
            await addServiceSchedule(form({ ...base, interval_km: 5000, last_service_odo: 1500, due_date: '2027-06-24', interval_months: 6 }))
            expect(supabase.tables.service_schedules[0]).toMatchObject({ interval_km: 5000, last_service_odo: 1500, due_date: '2027-06-24', interval_months: 6 })
        })

        test('needs at least one of them', async () => {
            expect((await addServiceSchedule(form(base))).error).toMatch(/distance or a date/i)
            expect(supabase.tables.service_schedules).toEqual([])
        })
    })

    describe('marking one done', () => {
        const done = { id: 'r', vehicle_id: 'bike', service_type: 'Insurance', date: '2026-12-24', cost: 4200 }

        test('a date-only one is logged as an expense, moves to the next date and can notify again', async () => {
            supabase.tables.service_schedules = [{ ...schedule({ due_date: '2026-12-28', interval_months: 12, notified_stage: 7, notified_on: '2026-12-21' }) }]
            expect(await completeServiceSchedule(form({ ...done, next_due_date: '2027-12-28' }))).toEqual({ success: true })
            expect(supabase.tables.logs[0]).toMatchObject({ type: 'EXPENSE', service_type: 'Insurance', cost: 4200, odometer_reading: null })
            expect(supabase.tables.service_schedules[0]).toMatchObject({ due_date: '2027-12-28', last_service_date: '2026-12-24', notified_stage: null, notified_on: null })
        })

        test('a date-only one with no next date is finished and removed', async () => {
            supabase.tables.service_schedules = [{ ...schedule({ due_date: '2026-12-28' }) }]
            expect(await completeServiceSchedule(form({ ...done, next_due_date: '' }))).toEqual({ success: true })
            expect(supabase.tables.service_schedules).toEqual([])
            expect(supabase.tables.logs).toHaveLength(1)
        })

        test('one with a distance is logged as a service at that odometer', async () => {
            supabase.tables.service_schedules = [{ ...schedule({ interval_km: 5000, last_service_odo: 0, due_date: '2026-12-28', interval_months: 6 }) }]
            await completeServiceSchedule(form({ ...done, odometer_reading: 1600, next_due_date: '2027-06-24' }))
            expect(supabase.tables.logs[0]).toMatchObject({ type: 'SERVICE', odometer_reading: 1600 })
            expect(supabase.tables.service_schedules[0]).toMatchObject({ last_service_odo: 1600, due_date: '2027-06-24' })
        })

        test('one with a distance cannot be done without the odometer', async () => {
            supabase.tables.service_schedules = [{ ...schedule({ interval_km: 5000, last_service_odo: 0 }) }]
            expect((await completeServiceSchedule(form(done))).error).toMatch(/odometer/i)
            expect(supabase.tables.logs).toEqual([])
        })
    })

    describe('the daily check', () => {
        const device = (endpoint: string, user_id: string = USER.id) => ({ endpoint, user_id, p256dh: 'k', auth: 'a' })
        const run = async (send: (to: { endpoint: string }) => Promise<'sent' | 'gone'> = async () => 'sent') => {
            const sent: [string, PushPayload][] = []
            const result = await sendDueReminders({
                supabase: createClient(supabase.url, 'secret'),
                date: TODAY,
                send: async (to, payload) => {
                    const outcome = await send(to)
                    if (outcome === 'sent') sent.push([to.endpoint, payload])
                    return outcome
                },
            }).then(() => null, (error: Error) => error)
            return { sent, error: result }
        }
        beforeEach(() => {
            supabase.tables.push_subscriptions = [device('phone')]
            supabase.tables.service_schedules = [
                { ...schedule({ id: 'ins', service_type: 'Insurance', due_date: '2026-12-31' }) },
                { ...schedule({ id: 'puc', service_type: 'PUC', due_date: '2026-12-25' }) },
                { ...schedule({ id: 'far', service_type: 'Tyres', due_date: '2027-12-25' }) },
            ]
        })

        test('sends one message per vehicle with everything due, then stays quiet', async () => {
            expect((await run()).sent).toEqual([['phone', { title: 'CB350RS', body: 'PUC due tomorrow\nInsurance due in 7 days', url: '/vehicles/bike', tag: 'reminders-bike' }]])
            expect(supabase.tables.service_schedules.map((s) => [s.notified_stage, s.notified_on])).toEqual([[7, TODAY], [1, TODAY], [null, null]])
            expect((await run()).sent).toEqual([])
        })

        test('reaches all your devices, and never someone else\'s', async () => {
            supabase.tables.push_subscriptions = [device('phone'), device('laptop'), device('stranger', 'someone-else')]
            expect((await run()).sent.map(([to]) => to)).toEqual(['phone', 'laptop'])
        })

        test('with no devices nothing is marked as sent', async () => {
            supabase.tables.push_subscriptions = []
            expect((await run()).sent).toEqual([])
            expect(supabase.tables.service_schedules[0].notified_stage).toBeNull()
        })

        test('a device that is gone is forgotten, and the reminder is not marked as sent', async () => {
            await run(async () => 'gone')
            expect(supabase.tables.push_subscriptions).toEqual([])
            expect(supabase.tables.service_schedules[0].notified_stage).toBeNull()
        })

        test('one failing device does not stop the others, but the failure is reported', async () => {
            supabase.tables.push_subscriptions = [device('broken'), device('phone')]
            const { sent, error } = await run(async (to) => {
                if (to.endpoint === 'broken') throw new Error('500')
                return 'sent'
            })
            expect(sent.map(([to]) => to)).toEqual(['phone'])
            expect(supabase.tables.service_schedules[0].notified_stage).toBe(7)
            expect(error?.message).toBe('1 notification failed: 500')
        })

        test('a database failure is reported instead of looking like nothing is due', async () => {
            supabase.failWhen(() => 540)
            expect((await run()).error).toBeTruthy()
        })

        test('a refused key is named as the reason', async () => {
            supabase.refuseKey('secret')
            expect((await run()).error?.message).toBe('The daily check could not read the database: Invalid API key')
        })
    })

    describe('turning notifications on', () => {
        const browser = (endpoint: string) => ({ endpoint, keys: { p256dh: 'key', auth: 'secret' } })

        test('saves this device once, however often it is repeated', async () => {
            const phone = browser('https://web.push.apple.com/abc')
            expect(await saveSubscription(phone)).toEqual({ success: true })
            await saveSubscription(phone)
            expect(supabase.tables.push_subscriptions).toHaveLength(1)
            expect(supabase.tables.push_subscriptions[0]).toMatchObject({ endpoint: phone.endpoint, p256dh: 'key', auth: 'secret', user_id: USER.id })
        })

        test.each(['https://evil.example/x', 'http://fcm.googleapis.com/x', 'https://fcm.googleapis.com.evil.example/x', 'https://evilpush.apple.com/x', 'nonsense'])('refuses %s, which is not a push service', async (endpoint) => {
            expect((await saveSubscription(browser(endpoint))).error).toBeTruthy()
            expect(supabase.tables.push_subscriptions).toEqual([])
        })
    })
})
