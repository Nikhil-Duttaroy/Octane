// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addMonths, format } from 'date-fns'
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { addFuelLog } from '@/app/fuel/actions'
import { addExpense, deleteLog, updateLog } from '@/app/logs/actions'
import { addServiceSchedule, completeServiceSchedule, deleteServiceSchedule } from '@/app/reminders/actions'
import { deleteVehicle } from '@/app/vehicles/actions'
import { AddExpenseDialog } from '@/components/expenses/add-expense-dialog'
import { AddFuelDialog } from '@/components/fuel/add-fuel-dialog'
import { HistoryList } from '@/components/history/history-list'
import { AddServiceDialog } from '@/components/reminders/add-service-dialog'
import { ServiceList } from '@/components/reminders/service-list'
import { VehicleCard } from '@/components/vehicles/vehicle-card'
import type { LogWithEfficiency, VehicleSummary } from '@/lib/types'

// The actions have their own tests against the Supabase stand-in; here they only succeed or fail.
vi.mock('@/app/fuel/actions', () => ({ addFuelLog: vi.fn() }))
vi.mock('@/app/logs/actions', () => ({ addExpense: vi.fn(), updateLog: vi.fn(), deleteLog: vi.fn() }))
vi.mock('@/app/reminders/actions', () => ({ addServiceSchedule: vi.fn(), completeServiceSchedule: vi.fn(), deleteServiceSchedule: vi.fn() }))
vi.mock('@/app/vehicles/actions', () => ({ deleteVehicle: vi.fn() }))

beforeAll(() => {
    // Browser APIs Radix uses that jsdom doesn't have.
    globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
    Element.prototype.hasPointerCapture = () => false
    Element.prototype.setPointerCapture = () => {}
    Element.prototype.scrollIntoView = () => {}
})
beforeEach(() => {
    vi.mocked(updateLog).mockReset().mockResolvedValue({ success: true })
    vi.mocked(deleteLog).mockReset().mockResolvedValue({ success: true })
    vi.mocked(addExpense).mockReset().mockResolvedValue({ success: true })
    vi.mocked(addFuelLog).mockReset().mockResolvedValue({ success: true })
    vi.mocked(completeServiceSchedule).mockReset().mockResolvedValue({ success: true })
})
afterEach(cleanup)

const user = userEvent.setup()
const click = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }))

const log = (id: string, liters: number, extra: Partial<LogWithEfficiency> = {}): LogWithEfficiency => ({
    id, vehicle_id: 'bike', type: 'FUEL', date: '2026-01-05', odometer_reading: 1200, cost: 500, notes: null, liters, price_per_liter: 100, is_full_tank: true, missed_fill: false, service_type: null, efficiency: 40, ...extra,
})
const schedule = { id: 'oil', vehicle_id: 'bike', service_type: 'Oil', interval_km: 3000, last_service_odo: 1000, last_service_date: null, interval_months: null, due_date: null, notified_stage: null, notified_on: null }

const summary: VehicleSummary = {
    vehicle: { id: 'bike', name: 'Duke', type: 'Bike', make: null, model: null, initial_odometer: 0, current_odometer: 1200 },
    avgMileage: 36.36,
    monthCost: 1150,
    lastPrice: 102.5,
    usualGap: 300,
    nextService: { ...schedule, service_type: 'Chain Lube', kmLeft: -100, daysLeft: null, status: 'overdue', progress: 100 },
}

test('closing a log while editing does not leave the next one in edit mode', async () => {
    render(<HistoryList vehicleId="bike" logs={[log('new', 5), log('old', 7)]} />)
    await user.click(screen.getByText('5 L'))
    await click(/edit/i)
    await click('Close')
    await user.click(screen.getByText('7 L'))
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull()
})

test('older logs can be edited too', async () => {
    render(<HistoryList vehicleId="bike" logs={[log('new', 5), log('old', 7)]} />)
    await user.click(screen.getByText('7 L'))
    await click(/edit/i)
    await click(/save/i)
    expect(vi.mocked(updateLog).mock.calls[0][0].get('id')).toBe('old')
})

test('a log is only deleted after confirming', async () => {
    render(<HistoryList vehicleId="bike" logs={[log('new', 5)]} />)
    await user.click(screen.getByText('5 L'))
    await click(/delete/i)
    expect(deleteLog).not.toHaveBeenCalled()
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: /delete/i }))
    expect(deleteLog).toHaveBeenCalledWith('new', 'bike')
})

test('a failed edit stays open and says why', async () => {
    vi.mocked(updateLog).mockResolvedValue({ error: 'Failed to update log' })
    render(<HistoryList vehicleId="bike" logs={[log('new', 5)]} />)
    await user.click(screen.getByText('5 L'))
    await click(/edit/i)
    await click(/save/i)
    expect(await screen.findByText('Failed to update log')).toBeTruthy()
    expect(screen.getByRole('button', { name: /save/i })).toBeTruthy()
})

test('partial fills are labelled in the history', () => {
    render(<HistoryList vehicleId="bike" logs={[log('a', 5, { is_full_tank: false, efficiency: null })]} />)
    expect(screen.getAllByText('Partial').length).toBeGreaterThan(0)
})

test('a reminder that fails to save stays open and says why', async () => {
    vi.mocked(addServiceSchedule).mockResolvedValue({ error: 'Failed to add service schedule' })
    render(<AddServiceDialog vehicleId="bike" currentOdometer={1000} />)
    await click(/add reminder/i)
    await user.type(screen.getByLabelText('What for'), 'Oil')
    await click(/set reminder/i)
    expect(await screen.findByText('Failed to add service schedule')).toBeTruthy()
})

test('losing the connection while saving a reminder is reported', async () => {
    vi.mocked(addServiceSchedule).mockRejectedValue(new Error('network'))
    render(<AddServiceDialog vehicleId="bike" currentOdometer={1000} />)
    await click(/add reminder/i)
    await user.type(screen.getByLabelText('What for'), 'Oil')
    await click(/set reminder/i)
    expect(await screen.findByText(/check your connection/i)).toBeTruthy()
})

test('marking a service done sends the cost', async () => {
    render(<ServiceList vehicleId="bike" currentOdometer={1200} schedules={[schedule]} />)
    await click(/mark oil as done/i)
    await user.type(await screen.findByLabelText(/cost/i), '1500')
    await click(/confirm done/i)
    const sent = Object.fromEntries(vi.mocked(completeServiceSchedule).mock.calls[0][0])
    expect(sent).toMatchObject({ id: 'oil', vehicle_id: 'bike', service_type: 'Oil', odometer_reading: '1200', cost: '1500' })
})

test('a reminder that fails to delete says so', async () => {
    vi.mocked(deleteServiceSchedule).mockResolvedValue({ error: 'Failed to delete the reminder' })
    render(<ServiceList vehicleId="bike" currentOdometer={1200} schedules={[schedule]} />)
    await click(/delete oil reminder/i)
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Failed to delete the reminder')).toBeTruthy()
})

test('a vehicle that fails to delete says so', async () => {
    vi.mocked(deleteVehicle).mockResolvedValue({ error: 'Failed to delete vehicle' })
    render(<VehicleCard summary={summary} />)
    await click(/options for duke/i)
    await user.click(await screen.findByRole('menuitem', { name: /delete/i }))
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText('Failed to delete vehicle')).toBeTruthy()
})

test('fuel can be logged from the dashboard card with the amount paid and last price', async () => {
    render(<VehicleCard summary={summary} />)
    await click(/log fuel/i)
    expect((screen.getByLabelText(/price/i) as HTMLInputElement).value).toBe('102.5')
    await user.type(screen.getByLabelText(/amount paid/i), '500')
    expect(screen.getByText('4.88 L')).toBeTruthy()
    await user.clear(screen.getByLabelText(/odometer/i))
    await user.type(screen.getByLabelText(/odometer/i), '1500')
    await click(/save/i)
    expect(Object.fromEntries(vi.mocked(addFuelLog).mock.calls[0][0])).toMatchObject({
        vehicle_id: 'bike', total_cost: '500', price_per_liter: '102.5', liters: '4.88', odometer_reading: '1500', is_full_tank: 'on',
    })
})

test('the fuel form points out an odometer that has not moved', async () => {
    render(<AddFuelDialog vehicleId="bike" vehicleName="Duke" currentOdometer={1200} lastPrice={null} usualGap={null} />)
    await click(/log fuel/i)
    expect(screen.getByText(/same as your last reading/i)).toBeTruthy()
    await user.clear(screen.getByLabelText(/odometer/i))
    await user.type(screen.getByLabelText(/odometer/i), '1520')
    expect(screen.getByText(/320 km since your last reading/i)).toBeTruthy()
})

test('the vehicle card shows mileage, this month and the overdue service', () => {
    render(<VehicleCard summary={summary} />)
    expect(screen.getByText('36.4')).toBeTruthy()
    expect(screen.getByText('₹1,150')).toBeTruthy()
    expect(screen.getByText('Chain Lube overdue by 100 km')).toBeTruthy()
})

test('history shows a heading for each month', () => {
    render(<HistoryList vehicleId="bike" logs={[log('dec', 5, { date: '2026-12-01' }), log('nov', 7, { date: '2026-11-20' })]} />)
    expect(screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['December 2026', 'November 2026'])
})

test('picking a preset sets the reminder interval', async () => {
    vi.mocked(addServiceSchedule).mockReset().mockResolvedValue({ success: true })
    render(<AddServiceDialog vehicleId="bike" currentOdometer={1000} />)
    await click(/add reminder/i)
    await user.type(screen.getByLabelText('What for'), 'Oil')
    await click('3,000 km')
    await click(/set reminder/i)
    expect(vi.mocked(addServiceSchedule).mock.calls[0][0].get('interval_km')).toBe('3000')
})

test('an odometer far above the usual distance has to be confirmed before it is saved', async () => {
    render(<AddFuelDialog vehicleId="bike" vehicleName="Duke" currentOdometer={1200} lastPrice={100} usualGap={300} />)
    await click(/log fuel/i)
    await user.type(screen.getByLabelText(/amount paid/i), '500')
    await user.clear(screen.getByLabelText(/odometer/i))
    await user.type(screen.getByLabelText(/odometer/i), '15000')
    await click('Save')
    expect(addFuelLog).not.toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', expect.stringContaining('13,800 km'))
    await click('Save anyway')
    expect(vi.mocked(addFuelLog).mock.calls[0][0].get('odometer_reading')).toBe('15000')
})

test('correcting a questioned odometer goes back to a normal save', async () => {
    render(<AddFuelDialog vehicleId="bike" vehicleName="Duke" currentOdometer={1200} lastPrice={100} usualGap={300} />)
    await click(/log fuel/i)
    await user.type(screen.getByLabelText(/amount paid/i), '500')
    await user.clear(screen.getByLabelText(/odometer/i))
    await user.type(screen.getByLabelText(/odometer/i), '15000')
    await click('Save')
    await user.type(screen.getByLabelText(/odometer/i), '{Backspace}')
    expect(screen.queryByRole('alert')).toBeNull()
    await click('Save')
    expect(vi.mocked(addFuelLog).mock.calls[0][0].get('odometer_reading')).toBe('1500')
})

test('a missed fill-up can be marked while logging fuel', async () => {
    render(<AddFuelDialog vehicleId="bike" vehicleName="Duke" currentOdometer={1200} lastPrice={100} usualGap={300} />)
    await click(/log fuel/i)
    await user.type(screen.getByLabelText(/amount paid/i), '500')
    await user.click(screen.getByLabelText(/missed/i))
    await click('Save')
    expect(vi.mocked(addFuelLog).mock.calls[0][0].get('missed_fill')).toBe('on')
})

test('a full tank after a missed fill-up says why it has no mileage', async () => {
    render(<HistoryList vehicleId="bike" logs={[log('a', 5, { missed_fill: true, efficiency: null })]} />)
    await user.click(screen.getByText('5 L'))
    expect(await screen.findByText(/missed/i)).toBeTruthy()
})

test('an expense is logged with its category, amount and date', async () => {
    render(<AddExpenseDialog vehicleId="bike" vehicleName="Duke" />)
    await click(/expense/i)
    await click('Toll')
    await user.type(screen.getByLabelText(/amount/i), '85')
    await click('Save')
    const sent = Object.fromEntries(vi.mocked(addExpense).mock.calls[0][0])
    expect(sent).toMatchObject({ vehicle_id: 'bike', service_type: 'Toll', cost: '85', date: expect.stringMatching(/^\d{4}-\d\d-\d\d$/) })
})

test('an expense can have a category of its own', async () => {
    render(<AddExpenseDialog vehicleId="bike" vehicleName="Duke" />)
    await click(/expense/i)
    await user.type(screen.getByLabelText(/what for/i), 'Phone mount')
    await user.type(screen.getByLabelText(/amount/i), '900')
    await click('Save')
    expect(vi.mocked(addExpense).mock.calls[0][0].get('service_type')).toBe('Phone mount')
})

test('an expense in the history has a name, no odometer, and can be edited without one', async () => {
    render(<HistoryList vehicleId="bike" logs={[log('x', 0, { type: 'EXPENSE', service_type: 'Parking', odometer_reading: null, liters: null, efficiency: null })]} />)
    expect(screen.queryByText(/km/)).toBeNull()
    await user.click(screen.getByText('Parking'))
    await click(/edit/i)
    expect(screen.queryByLabelText(/odometer/i)).toBeNull()
    await click(/save/i)
    expect(Object.fromEntries(vi.mocked(updateLog).mock.calls[0][0])).toMatchObject({ type: 'EXPENSE', service_type: 'Parking' })
})

const sentReminder = () => Object.fromEntries(vi.mocked(addServiceSchedule).mock.calls[0][0])

test('the insurance preset asks for an expiry date and nothing about distance', async () => {
    vi.mocked(addServiceSchedule).mockReset().mockResolvedValue({ success: true })
    render(<AddServiceDialog vehicleId="bike" currentOdometer={1000} />)
    await click(/add reminder/i)
    await click('Insurance')
    expect(screen.queryByLabelText(/km/i)).toBeNull()
    fireEvent.change(screen.getByLabelText('Due on'), { target: { value: '2027-03-01' } })
    await click(/set reminder/i)
    expect(sentReminder()).toEqual({ vehicle_id: 'bike', service_type: 'Insurance', due_date: '2027-03-01', interval_months: '12' })
})

test('a reminder can use a distance and a date together', async () => {
    vi.mocked(addServiceSchedule).mockReset().mockResolvedValue({ success: true })
    render(<AddServiceDialog vehicleId="bike" currentOdometer={1000} />)
    await click(/add reminder/i)
    await user.type(screen.getByLabelText('What for'), 'Oil')
    await click('Both')
    await click('6 months')
    await click(/set reminder/i)
    expect(sentReminder()).toMatchObject({
        interval_km: '500', last_service_odo: '1000', interval_months: '6', due_date: format(addMonths(new Date(), 6), 'yyyy-MM-dd'),
    })
})

test('a date reminder does not have to repeat', async () => {
    vi.mocked(addServiceSchedule).mockReset().mockResolvedValue({ success: true })
    render(<AddServiceDialog vehicleId="bike" currentOdometer={1000} />)
    await click(/add reminder/i)
    await click('PUC')
    await click('Never')
    fireEvent.change(screen.getByLabelText('Due on'), { target: { value: '2027-03-01' } })
    await click(/set reminder/i)
    expect(sentReminder().interval_months).toBe('')
})

const insurance = { ...schedule, id: 'ins', service_type: 'Insurance', interval_km: null, last_service_odo: null, due_date: '2099-03-01', interval_months: 12 }

test('marking insurance done suggests next year and does not ask for the odometer', async () => {
    render(<ServiceList vehicleId="bike" currentOdometer={1200} schedules={[insurance]} />)
    expect(screen.getByText('on 1 Mar 2099')).toBeTruthy()
    await click(/mark insurance as done/i)
    expect(screen.queryByLabelText(/odometer/i)).toBeNull()
    await click(/confirm done/i)
    expect(Object.fromEntries(vi.mocked(completeServiceSchedule).mock.calls[0][0])).toMatchObject({ id: 'ins', next_due_date: '2100-03-01' })
})

test('something renewed late counts from today', async () => {
    render(<ServiceList vehicleId="bike" currentOdometer={1200} schedules={[{ ...insurance, due_date: '2020-03-01' }]} />)
    await click(/mark insurance as done/i)
    expect((screen.getByLabelText(/next due/i) as HTMLInputElement).value).toBe(format(addMonths(new Date(), 12), 'yyyy-MM-dd'))
})
