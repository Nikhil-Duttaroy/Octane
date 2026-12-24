'use client'

import { addMonths, format } from 'date-fns'
import { Loader2, Plus } from 'lucide-react'
import { useState } from 'react'
import { addServiceSchedule } from '@/app/reminders/actions'
import { FormError, FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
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
import { cn } from '@/lib/utils'

type Basis = 'distance' | 'date' | 'both'

const BASES: { value: Basis; label: string }[] = [
    { value: 'distance', label: 'Distance' },
    { value: 'date', label: 'Date' },
    { value: 'both', label: 'Both' },
]
const DISTANCES = ['500', '3000', '5000', '10000']
const REPEATS = [
    { months: '', label: 'Never' },
    { months: '3', label: '3 months' },
    { months: '6', label: '6 months' },
    { months: '12', label: '1 year' },
]
/** Starting points for common reminders. Everything can still be changed. */
const COMMON: { item: string; basis: Basis; km?: string; months?: string }[] = [
    { item: 'Chain lube', basis: 'distance', km: '500' },
    { item: 'Engine oil', basis: 'both', km: '5000', months: '6' },
    { item: 'Insurance', basis: 'date', months: '12' },
    { item: 'PUC', basis: 'date', months: '12' },
]

const monthsFromNow = (months: string) => (months ? format(addMonths(new Date(), Number(months)), 'yyyy-MM-dd') : '')

interface AddServiceDialogProps {
    vehicleId: string
    currentOdometer: number
}

export function AddServiceDialog(props: AddServiceDialogProps) {
    const [open, setOpen] = useState(false)

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" aria-label="Add reminder">
                    <Plus />
                    Add
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add reminder</DialogTitle>
                    <DialogDescription>By distance, by date, or whichever comes first.</DialogDescription>
                </DialogHeader>
                <ReminderForm {...props} onSaved={() => setOpen(false)} />
            </DialogContent>
        </Dialog>
    )
}

/** Separate from the dialog so every opening starts with a fresh form. */
function ReminderForm({ vehicleId, currentOdometer, onSaved }: AddServiceDialogProps & { onSaved: () => void }) {
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [item, setItem] = useState('')
    const [basis, setBasis] = useState<Basis>('distance')
    const [intervalKm, setIntervalKm] = useState('500')
    const [months, setMonths] = useState('')
    // Until a date is picked, a service counts from today. An expiry date can't be guessed.
    const [pickedDate, setPickedDate] = useState<string | null>(null)
    const dueDate = pickedDate ?? (basis === 'both' ? monthsFromNow(months) : '')

    function choose({ item, basis, km, months }: (typeof COMMON)[number]) {
        setItem(item)
        setBasis(basis)
        if (km) setIntervalKm(km)
        setMonths(months ?? '')
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const result = await addServiceSchedule(new FormData(event.currentTarget))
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
            <FormField label="What for" htmlFor="service_type">
                <Input id="service_type" name="service_type" placeholder="Chain lube" value={item} onChange={(e) => setItem(e.target.value)} required />
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {COMMON.map((common) => (
                        <Choice key={common.item} chosen={item === common.item} onClick={() => choose(common)}>{common.item}</Choice>
                    ))}
                </div>
            </FormField>

            <ChoiceGroup label="Remind me by" className="grid-cols-3">
                {BASES.map(({ value, label }) => (
                    <Choice key={value} chosen={basis === value} onClick={() => setBasis(value)}>{label}</Choice>
                ))}
            </ChoiceGroup>

            {basis !== 'date' && (
                <>
                    <FormField label="Repeat every (km)" htmlFor="interval_km">
                        <Input id="interval_km" name="interval_km" type="number" inputMode="numeric" min="1" step="1" value={intervalKm} onChange={(e) => setIntervalKm(e.target.value)} required />
                        <div className="grid grid-cols-4 gap-2">
                            {DISTANCES.map((km) => (
                                <Choice key={km} chosen={intervalKm === km} onClick={() => setIntervalKm(km)}>{formatNumber(Number(km))} km</Choice>
                            ))}
                        </div>
                    </FormField>
                    <FormField label="Last done at (km)" htmlFor="last_service_odo">
                        <Input id="last_service_odo" name="last_service_odo" type="number" inputMode="decimal" min="0" step="0.1" defaultValue={currentOdometer} required />
                    </FormField>
                </>
            )}

            {basis !== 'distance' && (
                <>
                    <input type="hidden" name="interval_months" value={months} />
                    <ChoiceGroup label="Repeat after" className="grid-cols-4">
                        {REPEATS.map(({ months: value, label }) => (
                            <Choice key={label} chosen={months === value} onClick={() => setMonths(value)}>{label}</Choice>
                        ))}
                    </ChoiceGroup>
                    <FormField label="Due on" htmlFor="due_date">
                        <Input id="due_date" name="due_date" type="date" value={dueDate} onChange={(e) => setPickedDate(e.target.value)} required />
                    </FormField>
                </>
            )}

            <FormError>{error}</FormError>
            <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="animate-spin" />}
                Set reminder
            </Button>
        </form>
    )
}

function ChoiceGroup({ label, className, children }: { label: string; className: string; children: React.ReactNode }) {
    return (
        <div role="group" aria-label={label} className="grid gap-2">
            <span className="text-sm leading-none font-medium">{label}</span>
            <div className={cn('grid gap-2', className)}>{children}</div>
        </div>
    )
}

function Choice({ chosen, onClick, children }: { chosen: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <Button type="button" size="sm" variant={chosen ? 'default' : 'outline'} aria-pressed={chosen} className="px-1 text-xs" onClick={onClick}>
            {children}
        </Button>
    )
}
