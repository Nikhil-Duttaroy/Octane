import { describe, expect, test } from 'vitest'
import { currentMonth } from '@/lib/format'
import { axisTicks, groupByMonth, litersFor, mileageTrend, spentInMonth } from '@/lib/fuel'
import { dueServices } from '@/lib/services'
import type { Log, LogWithEfficiency } from '@/lib/types'

const log = (id: string, date: string, odometer_reading: number, extra: Partial<LogWithEfficiency> = {}): LogWithEfficiency => ({
    id, vehicle_id: 'bike', type: 'FUEL', date, odometer_reading, cost: 100, notes: null, liters: 1, price_per_liter: 100, is_full_tank: true, missed_fill: false, service_type: null, efficiency: null, ...extra,
})

describe('litres from the amount paid', () => {
    test.each([
        ['500', '102.5', 4.88],
        ['1000', '100', 10],
        ['', '100', null],
        ['500', '', null],
        ['500', '0', null],
        ['-5', '100', null],
        ['0.1', '100', null], // rounds to no fuel at all
    ])('₹%s at ₹%s per litre is %s L', (amount, price, liters) => {
        expect(litersFor(amount, price)).toBe(liters)
    })
})

test('history is grouped by month, newest first, with what each month cost', () => {
    const logs: Log[] = [log('c', '2026-11-20', 1400), log('late', '2026-10-30', 1300, { cost: null }), log('b', '2026-11-02', 1200, { cost: 250.5 }), log('a', '2025-11-05', 1000)]
    expect(groupByMonth(logs).map((m) => [m.month, m.total, m.logs.map((l) => l.id)])).toEqual([
        ['2026-11', 350.5, ['c', 'b']],
        ['2026-10', 0, ['late']],
        ['2025-11', 100, ['a']],
    ])
})

test('two entries on the same day are ordered by odometer, highest first', () => {
    const [month] = groupByMonth([log('morning', '2026-11-20', 1000), log('evening', '2026-11-20', 1200)])
    expect(month.logs.map((l) => l.id)).toEqual(['evening', 'morning'])
})

test('the mileage trend runs oldest to newest and skips fills without a mileage', () => {
    const logs = [log('c', '2026-11-20', 1400, { efficiency: 40 }), log('p', '2026-11-10', 1300), log('b', '2026-11-02', 1200, { efficiency: 35 })]
    expect(mileageTrend(logs)).toEqual([
        { id: 'b', date: '2026-11-02', mileage: 35 },
        { id: 'c', date: '2026-11-20', mileage: 40 },
    ])
})

test('month spend covers fuel and services in that month only', () => {
    const logs = [log('a', '2026-12-01', 1400, { cost: 900 }), log('s', '2026-12-31', 1400, { type: 'SERVICE', cost: 250 }), log('b', '2026-11-30', 1300, { cost: 5000 })]
    expect(spentInMonth(logs, '2026-12')).toBe(1150)
})

test('the current month follows Indian time, not the server clock', () => {
    expect(currentMonth(new Date('2026-11-30T19:00:00Z'))).toBe('2026-12') // 00:30 on 1 December in India
    expect(currentMonth(new Date('2026-11-30T18:00:00Z'))).toBe('2026-11')
})

describe('services due', () => {
    const schedule = (service_type: string, interval_km: number, last_service_odo: number | null) => ({
        id: service_type, vehicle_id: 'bike', service_type, interval_km, last_service_odo, last_service_date: null, interval_months: null, due_date: null, notified_stage: null, notified_on: null,
    })

    test('the most urgent comes first', () => {
        const due = dueServices([schedule('Oil', 3000, 1000), schedule('Chain', 300, 1000), schedule('Air filter', 750, 1000)], 1700)
        expect(due.map((s) => [s.service_type, s.kmLeft, s.status])).toEqual([
            ['Chain', -400, 'overdue'],
            ['Air filter', 50, 'soon'],
            ['Oil', 2300, 'ok'],
        ])
    })

    test('a service is overdue exactly when its distance is used up', () => {
        expect(dueServices([schedule('Chain', 300, 1000)], 1300)[0]).toMatchObject({ kmLeft: 0, status: 'overdue', progress: 100 })
    })

    test('progress never goes outside 0 to 100', () => {
        expect(dueServices([schedule('Chain', 300, 1000)], 5000)[0].progress).toBe(100)
        expect(dueServices([schedule('Chain', 300, 1000)], 900)[0].progress).toBe(0)
    })
})

test.each([
    [[28.7, 30.8, 36], [25, 30, 35, 40]],
    [[12, 16], [10, 15, 20]],
    [[22, 71], [20, 40, 60, 80]],
    [[40, 40], [35, 40, 45]], // a flat line still gets room above and below
    [[3, 4], [0, 5]],
])('the chart axis for %j uses even, round steps', (values, ticks) => {
    expect(axisTicks(values)).toEqual(ticks)
})
