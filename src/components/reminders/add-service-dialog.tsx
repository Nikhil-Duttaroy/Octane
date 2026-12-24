'use client'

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

const PRESETS = [500, 3000, 5000, 10000]

interface AddServiceDialogProps {
    vehicleId: string
    currentOdometer: number
}

export function AddServiceDialog({ vehicleId, currentOdometer }: AddServiceDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [intervalKm, setIntervalKm] = useState('500')

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const result = await addServiceSchedule(new FormData(event.currentTarget))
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
                <Button variant="outline" size="sm" aria-label="Add reminder">
                    <Plus />
                    Add
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add service reminder</DialogTitle>
                    <DialogDescription>See when maintenance is due, based on your odometer.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <input type="hidden" name="vehicle_id" value={vehicleId} />
                    <FormField label="Service" htmlFor="service_type">
                        <Input id="service_type" name="service_type" placeholder="Chain lube" required />
                    </FormField>
                    <FormField label="Repeat every (km)" htmlFor="interval_km">
                        <Input id="interval_km" name="interval_km" type="number" inputMode="numeric" min="1" step="1" value={intervalKm} onChange={(e) => setIntervalKm(e.target.value)} required />
                        <div className="grid grid-cols-4 gap-2">
                            {PRESETS.map((km) => (
                                <Button key={km} type="button" size="sm" variant={intervalKm === String(km) ? 'default' : 'outline'} className="px-1 text-xs" onClick={() => setIntervalKm(String(km))}>
                                    {formatNumber(km)} km
                                </Button>
                            ))}
                        </div>
                    </FormField>
                    <FormField label="Last done at (km)" htmlFor="last_service_odo">
                        <Input id="last_service_odo" name="last_service_odo" type="number" inputMode="decimal" min="0" step="0.1" defaultValue={currentOdometer} required />
                    </FormField>
                    <FormError>{error}</FormError>
                    <Button type="submit" disabled={loading}>
                        {loading && <Loader2 className="animate-spin" />}
                        Set reminder
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
