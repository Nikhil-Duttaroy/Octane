'use client'

import { useState } from 'react'
import { format } from 'date-fns'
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

export function CompleteServiceDialog({ schedule, currentOdometer }: CompleteServiceDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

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
                        This resets the reminder and adds the service to your history.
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
                        <FormField label="Odometer (km)" htmlFor="done_odometer">
                            <Input id="done_odometer" name="odometer_reading" type="number" inputMode="decimal" min="0" step="0.1" defaultValue={currentOdometer} required />
                        </FormField>
                        <FormField label="Date" htmlFor="done_date">
                            <Input id="done_date" name="date" type="date" defaultValue={format(new Date(), 'yyyy-MM-dd')} required />
                        </FormField>
                    </div>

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
