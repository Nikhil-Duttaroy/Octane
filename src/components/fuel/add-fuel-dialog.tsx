'use client'

import { format } from 'date-fns'
import { Fuel, Loader2 } from 'lucide-react'
import { useState } from 'react'
import { addFuelLog } from '@/app/fuel/actions'
import { FormError, FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { formatNumber } from '@/lib/format'
import { litersFor } from '@/lib/fuel'
import { odometerWarning } from '@/lib/odometer-check'

interface AddFuelDialogProps {
    vehicleId: string
    vehicleName: string
    currentOdometer: number
    /** Price per litre of the previous fill, used as the starting value. */
    lastPrice: number | null
    /** Typical distance between fill-ups, used to spot typos. */
    usualGap: number | null
    className?: string
}

export function AddFuelDialog({ className, ...form }: AddFuelDialogProps) {
    const [open, setOpen] = useState(false)

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className={className}>
                    <Fuel />
                    Log fuel
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Log fuel</DialogTitle>
                    <DialogDescription>{form.vehicleName}</DialogDescription>
                </DialogHeader>
                <FuelForm {...form} onSaved={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    )
}

/** Separate from the dialog so every opening starts with a fresh form. */
function FuelForm({ vehicleId, currentOdometer, lastPrice, usualGap, onSaved }: Omit<AddFuelDialogProps, 'className'> & { onSaved: () => void }) {
    const [amount, setAmount] = useState('')
    const [price, setPrice] = useState(lastPrice?.toString() ?? '')
    const [odometer, setOdometer] = useState(currentOdometer.toString())
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [warning, setWarning] = useState<string | null>(null)
    const liters = litersFor(amount, price)

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()

        // Asked once: saving again without changing the reading confirms it.
        const doubt = warning ? null : odometerWarning(Number(odometer), currentOdometer, usualGap)
        if (doubt) return setWarning(doubt)

        setLoading(true)
        setError(null)

        try {
            const result = await addFuelLog(new FormData(event.currentTarget))
            if (result.error) setError(result.error)
            else onSaved()
        } catch {
            setError('Failed to save. Please check your connection and try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <form onSubmit={handleSubmit} className="grid gap-4">
            <input type="hidden" name="vehicle_id" value={vehicleId} />
            <input type="hidden" name="liters" value={liters ?? ''} />

            <div className="grid grid-cols-2 gap-3">
                <FormField label="Amount paid (₹)" htmlFor="fuel_amount">
                    <Input id="fuel_amount" name="total_cost" type="number" inputMode="decimal" min="0.01" step="0.01" placeholder="500" value={amount} onChange={(e) => setAmount(e.target.value)} required />
                </FormField>
                <FormField label="Price per litre (₹)" htmlFor="fuel_price">
                    <Input id="fuel_price" name="price_per_liter" type="number" inputMode="decimal" min="0.01" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
                </FormField>
            </div>

            <div className="flex items-center justify-between rounded-md bg-muted px-3 py-2.5 text-sm" aria-live="polite">
                <span className="text-muted-foreground">Fuel</span>
                <span className="font-semibold">{liters === null ? '–' : `${formatNumber(liters)} L`}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <FormField label="Odometer (km)" htmlFor="fuel_odometer" hint={odometerHint(odometer, currentOdometer)}>
                    <Input id="fuel_odometer" name="odometer_reading" type="number" inputMode="decimal" min="0" step="0.1" value={odometer} onChange={(e) => { setOdometer(e.target.value); setWarning(null) }} required />
                </FormField>
                <FormField label="Date" htmlFor="fuel_date">
                    <Input id="fuel_date" name="date" type="date" defaultValue={format(new Date(), 'yyyy-MM-dd')} required />
                </FormField>
            </div>

            <label htmlFor="is_full_tank" className="flex min-h-11 items-center gap-3 text-sm sm:min-h-0">
                <Checkbox id="is_full_tank" name="is_full_tank" defaultChecked className="size-5" />
                <span>
                    Filled to the top
                    <span className="block text-xs text-muted-foreground">Mileage is measured between full tanks</span>
                </span>
            </label>

            <label htmlFor="missed_fill" className="flex min-h-11 items-center gap-3 text-sm sm:min-h-0">
                <Checkbox id="missed_fill" name="missed_fill" className="size-5" />
                <span>
                    I missed logging a fill-up before this
                    <span className="block text-xs text-muted-foreground">Mileage starts again from the next full tank</span>
                </span>
            </label>

            {warning && <p role="alert" className="text-sm text-yellow-500">{warning}</p>}
            <FormError>{error}</FormError>
            <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}
                {warning ? 'Save anyway' : 'Save'}
            </Button>
        </form>
    )
}

function odometerHint(value: string, last: number) {
    const distance = Number(value) - last
    if (value === '' || Number.isNaN(distance)) return `Last reading: ${formatNumber(last)} km`
    if (distance === 0) return 'Same as your last reading'
    if (distance < 0) return `Lower than your last reading (${formatNumber(last)} km)`
    return `${formatNumber(distance)} km since your last reading`
}
