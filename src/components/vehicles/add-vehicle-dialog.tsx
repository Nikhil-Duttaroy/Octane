'use client'

import { useState } from 'react'
import { addVehicle } from '@/app/vehicles/actions'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import { Loader2, Plus } from 'lucide-react'

export function AddVehicleDialog() {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const formData = new FormData(event.currentTarget)
            const result = await addVehicle(formData)

            if (result?.error) {
                setError(result.error)
                return
            }

            setOpen(false)
        } catch (err) {
            setError('Failed to save. Please check your connection and try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="w-full sm:w-auto bg-primary text-primary-foreground hover:bg-primary/90">
                    <Plus className="mr-2 h-4 w-4" />
                    Add Vehicle
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Add New Vehicle</DialogTitle>
                    <DialogDescription>
                        Track fuel and maintenance for your bike or car.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4 py-4">
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="type" className="text-right">
                            Type
                        </Label>
                        <div className="col-span-3">
                            <Select name="type" required defaultValue="Bike">
                                <SelectTrigger>
                                    <SelectValue placeholder="Select type" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Bike">Bike / Motorcycle</SelectItem>
                                    <SelectItem value="Car">Car</SelectItem>
                                    <SelectItem value="Scooter">Scooter</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="name" className="text-right">
                            Nickname
                        </Label>
                        <Input
                            id="name"
                            name="name"
                            placeholder="e.g. The Beast"
                            className="col-span-3"
                            required
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="make" className="text-right">
                            Make
                        </Label>
                        <Input
                            id="make"
                            name="make"
                            placeholder="e.g. KTM"
                            className="col-span-3"
                            required
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="model" className="text-right">
                            Model
                        </Label>
                        <Input
                            id="model"
                            name="model"
                            placeholder="e.g. Duke 390"
                            className="col-span-3"
                        />
                    </div>
                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="initial_odometer" className="text-right">
                            Odometer
                        </Label>
                        <div className="col-span-3 relative">
                            <Input
                                id="initial_odometer"
                                name="initial_odometer"
                                type="number"
                                step="0.1"
                                placeholder="0"
                                required
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">
                                km
                            </span>
                        </div>
                    </div>
                    <DialogFooter className="flex-col gap-2 sm:flex-row">
                        {error && (
                            <p className="text-sm text-destructive text-center sm:text-left flex-1">{error}</p>
                        )}
                        <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save Vehicle
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
