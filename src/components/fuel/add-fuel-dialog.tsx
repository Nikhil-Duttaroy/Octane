'use client'

import { useState } from 'react'
import { addFuelLog } from '@/app/fuel/actions'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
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
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { CalendarIcon, Fuel, Loader2 } from 'lucide-react'

interface AddFuelDialogProps {
    vehicleId: string
    currentOdometer: number
}

export function AddFuelDialog({ vehicleId, currentOdometer }: AddFuelDialogProps) {
    const [open, setOpen] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [date, setDate] = useState<Date | undefined>(new Date())

    // State for calculations
    const [liters, setLiters] = useState<string>('')
    const [price, setPrice] = useState<string>('')
    const [total, setTotal] = useState<string>('')

    // Auto-calculate Total Cost or Price/L
    const handleCalc = (field: 'liters' | 'price' | 'total', value: string) => {
        // Simple logic: if we have 2 fields, calc the 3rd. 
        // Prioritize: Liters * Price = Total
        if (field === 'liters') {
            setLiters(value)
            if (price && value) setTotal((parseFloat(value) * parseFloat(price)).toFixed(2))
        } else if (field === 'price') {
            setPrice(value)
            if (liters && value) setTotal((parseFloat(liters) * parseFloat(value)).toFixed(2))
        } else if (field === 'total') {
            setTotal(value)
            // If total changes, usually we keep Price fixed and change Liters, or vice versa? 
            // Let's just update total for now to allow manual override
        }
    }

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault()
        setLoading(true)
        setError(null)

        try {
            const formData = new FormData(event.currentTarget)

            // Append standard date string
            if (date) {
                formData.append('date', format(date, 'yyyy-MM-dd'))
            }

            const result = await addFuelLog(formData)

            if (result?.error) {
                setError(result.error)
                setLoading(false)
                return
            }

            setOpen(false)
            // Reset form
            setLiters('')
            setPrice('')
            setTotal('')
        } catch (err) {
            setError('Failed to save. Please check your connection and try again.')
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button>
                    <Fuel className="mr-2 h-4 w-4" />
                    Log Fuel
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Log Fuel Entry</DialogTitle>
                    <DialogDescription>
                        Add details of your latest refill.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="grid gap-4 py-4">
                    <input type="hidden" name="vehicle_id" value={vehicleId} />

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="date" className="text-right">
                            Date
                        </Label>
                        <div className="col-span-3">
                            <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant={"outline"}
                                        className={cn(
                                            "w-full justify-start text-left font-normal",
                                            !date && "text-muted-foreground"
                                        )}
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {date ? format(date, "PPP") : <span>Pick a date</span>}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0">
                                    <Calendar
                                        mode="single"
                                        selected={date}
                                        onSelect={setDate}
                                        initialFocus
                                    />
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="odometer_reading" className="text-right">
                            Odometer
                        </Label>
                        <div className="col-span-3 relative">
                            <Input
                                id="odometer_reading"
                                name="odometer_reading"
                                type="number"
                                step="0.1"
                                placeholder={currentOdometer.toString()}
                                defaultValue={currentOdometer}
                                required
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">km</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="liters" className="text-right">
                            Volume
                        </Label>
                        <div className="col-span-3 relative">
                            <Input
                                id="liters"
                                name="liters"
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={liters}
                                onChange={(e) => handleCalc('liters', e.target.value)}
                                required
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">L</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="price_per_liter" className="text-right">
                            Price/L
                        </Label>
                        <div className="col-span-3 relative">
                            <Input
                                id="price_per_liter"
                                name="price_per_liter"
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={price}
                                onChange={(e) => handleCalc('price', e.target.value)}
                                required
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">₹</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="total_cost" className="text-right">
                            Total Cost
                        </Label>
                        <div className="col-span-3 relative">
                            <Input
                                id="total_cost"
                                name="total_cost"
                                type="number"
                                step="0.01"
                                placeholder="0.00"
                                value={total}
                                onChange={(e) => handleCalc('total', e.target.value)}
                                required
                            />
                            <span className="absolute right-3 top-2.5 text-xs text-muted-foreground">₹</span>
                        </div>
                    </div>

                    <div className="grid grid-cols-4 items-center gap-4">
                        <Label htmlFor="is_full_tank" className="text-right">
                            Full Tank
                        </Label>
                        <div className="col-span-3 flex items-center space-x-2">
                            <Checkbox id="is_full_tank" name="is_full_tank" defaultChecked />
                            <label
                                htmlFor="is_full_tank"
                                className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                            >
                                Reset efficiency calc
                            </label>
                        </div>
                    </div>

                    <DialogFooter className="flex-col gap-2 sm:flex-row">
                        {error && (
                            <p className="text-sm text-destructive text-center sm:text-left flex-1">{error}</p>
                        )}
                        <Button type="submit" disabled={loading} className="w-full sm:w-auto">
                            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Save Log
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
