'use client'

import { Loader2, Plus } from 'lucide-react'
import { useState } from 'react'
import { addVehicle } from '@/app/vehicles/actions'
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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'

export function AddVehicleDialog({ variant = 'default' }: { variant?: 'default' | 'outline' }) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const result = await addVehicle(new FormData(event.currentTarget))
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
                <Button variant={variant}>
                    <Plus />
                    Add vehicle
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add vehicle</DialogTitle>
                    <DialogDescription>Track fuel and maintenance for your bike or car.</DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4">
                    <div className="grid grid-cols-2 gap-3">
                        <FormField label="Nickname" htmlFor="name">
                            <Input id="name" name="name" placeholder="The Beast" required />
                        </FormField>
                        <FormField label="Type" htmlFor="type">
                            <Select name="type" required defaultValue="Bike">
                                <SelectTrigger id="type">
                                    <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Bike">Motorcycle</SelectItem>
                                    <SelectItem value="Scooter">Scooter</SelectItem>
                                    <SelectItem value="Car">Car</SelectItem>
                                </SelectContent>
                            </Select>
                        </FormField>
                        <FormField label="Make" htmlFor="make">
                            <Input id="make" name="make" placeholder="KTM" required />
                        </FormField>
                        <FormField label="Model" htmlFor="model">
                            <Input id="model" name="model" placeholder="Duke 390" />
                        </FormField>
                    </div>
                    <FormField label="Odometer now (km)" htmlFor="initial_odometer">
                        <Input id="initial_odometer" name="initial_odometer" type="number" inputMode="decimal" min="0" step="0.1" placeholder="0" required />
                    </FormField>
                    <FormError>{error}</FormError>
                    <Button type="submit" disabled={loading}>
                        {loading && <Loader2 className="animate-spin" />}
                        Save vehicle
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    )
}
