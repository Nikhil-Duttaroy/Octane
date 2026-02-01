'use client'

import { useState } from 'react'
import { addServiceSchedule } from '@/app/reminders/actions'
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
import { Wrench, Loader2 } from 'lucide-react'
import { Slider } from '@/components/ui/slider'

interface AddServiceDialogProps {
    vehicleId: string
    currentOdometer: number
}

export function AddServiceDialog({ vehicleId, currentOdometer }: AddServiceDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [interval, setInterval] = useState([500]) // Default 500km for chain lube

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        const formData = new FormData(event.currentTarget)

        await addServiceSchedule(formData)

        setLoading(false)
        setOpen(false)
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm">
                    <Wrench className="mr-2 h-4 w-4" />
                    Add Schedule
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Add Service Schedule</DialogTitle>
                    <DialogDescription>
                        Get reminded when maintenance is due.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-6 py-4">
                    <input type="hidden" name="vehicle_id" value={vehicleId} />

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="service_type" className="text-right">
                            Service
                        </Label>
                        <Input
                            id="service_type"
                            name="service_type"
                            placeholder="e.g. Chain Lube"
                            className="col-span-3"
                            required
                        />
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="last_service_odo" className="text-right">
                            Last Done At
                        </Label>
                        <div className="col-span-3 relative">
                            <Input
                                id="last_service_odo"
                                name="last_service_odo"
                                type="number"
                                defaultValue={currentOdometer}
                                className="col-span-3"
                                required
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">km</span>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <div className="flex justify-between">
                            <Label>Interval</Label>
                            <span className="text-sm text-muted-foreground">{interval[0]} km</span>
                        </div>
                        <Slider
                            name="interval_km_slider" // We will intercept this or just set hidden input
                            defaultValue={[500]}
                            max={10000}
                            step={100}
                            onValueChange={setInterval}
                            className="w-full"
                        />
                        {/* Hidden real input because Slider doesn't natively submit form data well without customization in some versions */}
                        <input type="hidden" name="interval_km" value={interval[0]} />

                        <div className="flex justify-between text-xs text-muted-foreground px-1">
                            <span>Frequent (Chain)</span>
                            <span>Regular (Oil)</span>
                        </div>
                    </div>

                    <DialogFooter>
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Set Reminder
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
