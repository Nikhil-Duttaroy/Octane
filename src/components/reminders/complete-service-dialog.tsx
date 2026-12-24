'use client'

import { useState } from 'react'
import { addMonths, format, parseISO } from 'date-fns'
import { Check, Loader2 } from 'lucide-react'
import { completeServiceSchedule } from '@/app/reminders/actions'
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
import type { ServiceSchedule } from '@/lib/types'

interface CompleteServiceDialogProps {
    schedule: ServiceSchedule
    currentOdometer: number
}

/** When it's due next, if it repeats: counted from the old due date, or from today if that has passed. */
function nextDueDate({ due_date, interval_km, interval_months }: ServiceSchedule): string {
    if (due_date === null || interval_months === null) return ''
    const today = format(new Date(), 'yyyy-MM-dd')
    const from = interval_km === null && due_date > today ? due_date : today
    return format(addMonths(parseISO(from), interval_months), 'yyyy-MM-dd')
}

export function CompleteServiceDialog({ schedule, currentOdometer }: CompleteServiceDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const byDistance = schedule.interval_km !== null

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const result = await completeServiceSchedule(new FormData(event.currentTarget))
            if (result.error) setError(result.error)
            else setOpen(false)
        } catch {
            setError('Failed to save. Please check your connection and try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" aria-label={`Mark ${schedule.service_type} as done`}>
                    <Check />
                    Done
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{schedule.service_type} done?</DialogTitle>
                    <DialogDescription>
                        This resets the reminder and adds it to your history.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <input type="hidden" name="id" value={schedule.id} />
                    <input type="hidden" name="vehicle_id" value={schedule.vehicle_id} />
                    <input type="hidden" name="service_type" value={schedule.service_type} />

                    <FormField label="Cost (₹)" htmlFor="done_cost">
                        <Input id="done_cost" name="cost" type="number" inputMode="decimal" min="0" step="0.01" placeholder="Optional" />
                    </FormField>
                    <div className="grid grid-cols-2 gap-3">
                        {byDistance && (
                            <FormField label="Odometer (km)" htmlFor="done_odometer">
                                <Input id="done_odometer" name="odometer_reading" type="number" inputMode="decimal" min="0" step="0.1" defaultValue={currentOdometer} required />
                            </FormField>
                        )}
                        <FormField label="Done on" htmlFor="done_date">
                            <Input id="done_date" name="date" type="date" defaultValue={format(new Date(), 'yyyy-MM-dd')} required />
                        </FormField>
                        {schedule.due_date && (
                            <FormField label="Next due on" htmlFor="done_next" className={byDistance ? 'col-span-2' : undefined}>
                                <Input id="done_next" name="next_due_date" type="date" defaultValue={nextDueDate(schedule)} />
                            </FormField>
                        )}
                    </div>
                    {schedule.due_date && (
                        <p className="text-xs text-muted-foreground">
                            {byDistance ? 'Leave the next date empty to go by distance only.' : 'Leave the next date empty if this was the last time.'}
                        </p>
                    )}

                    <FormError>{error}</FormError>
                    <Button type="submit" disabled={loading}>
                        {loading && <Loader2 className="animate-spin" />}
                        Confirm done
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
