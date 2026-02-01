'use client'

import { format } from 'date-fns'
import { Fuel, Wrench, Gauge, Banknote, Edit2, TrendingUp } from 'lucide-react'
import { useState, useTransition } from 'react'

import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { updateLog } from '@/app/reminders/actions' // Borrowing from reminders for now, should move to shared
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface LogDetailsDialogProps {
    log: any
    isOpen: boolean
    onClose: () => void
    isLatest: boolean
}

export function LogDetailsDialog({ log, isOpen, onClose, isLatest }: LogDetailsDialogProps) {
    const [isEditing, setIsEditing] = useState(false)
    const [isPending, startTransition] = useTransition()

    if (!log) return null

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        formData.append('id', log.id)
        formData.append('vehicle_id', log.vehicle_id)

        startTransition(async () => {
            const result = await updateLog(formData)
            if (result.success) {
                setIsEditing(false)
                onClose()
            }
        })
    }

    const Icon = log.type === 'SERVICE' ? Wrench : Fuel
    const colorClass = log.type === 'SERVICE' ? 'text-orange-500 bg-orange-500/10' : 'text-blue-500 bg-blue-500/10'

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <div className="flex items-center gap-4">
                        <div className={cn("p-3 rounded-full", colorClass)}>
                            <Icon className="h-6 w-6" />
                        </div>
                        <div>
                            <DialogTitle>{log.type === 'SERVICE' ? 'Service Record' : 'Fuel Log'}</DialogTitle>
                            <DialogDescription>
                                {format(new Date(log.date), 'MMMM d, yyyy')}
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                {!isEditing ? (
                    <div className="grid gap-6 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Odometer</Label>
                                <div className="flex items-center gap-2 font-medium">
                                    <Gauge className="h-4 w-4 text-muted-foreground" />
                                    {log.odometer_reading.toLocaleString()} km
                                </div>
                            </div>
                            <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Cost</Label>
                                <div className="flex items-center gap-2 font-medium">
                                    <Banknote className="h-4 w-4 text-muted-foreground" />
                                    ₹{log.cost}
                                </div>
                            </div>
                        </div>

                        {log.type === 'FUEL' ? (
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-1">
                                    <Label className="text-xs text-muted-foreground">Volume</Label>
                                    <div className="font-medium">{log.liters} L</div>
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs text-muted-foreground">Price/L</Label>
                                    <div className="font-medium">₹{log.price_per_liter}</div>
                                </div>
                                <div className="space-y-1 col-span-2">
                                    <Label className="text-xs text-muted-foreground">Efficiency (Mileage)</Label>
                                    <div className="font-medium flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-green-500" />
                                        {log.efficiency > 0 ? `${log.efficiency.toFixed(2)} km/L` : 'N/A'}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                <Label className="text-xs text-muted-foreground">Service Type</Label>
                                <div className="font-medium">{log.service_type}</div>
                            </div>
                        )}

                        {log.notes && (
                            <div className="space-y-1 bg-muted/50 p-3 rounded-md text-sm italic text-muted-foreground">
                                "{log.notes}"
                            </div>
                        )}
                    </div>
                ) : (
                    <form id="edit-form" onSubmit={handleSubmit} className="grid gap-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Odometer</Label>
                                <Input name="odometer_reading" type="number" step="0.1" defaultValue={log.odometer_reading} required />
                            </div>
                            <div className="space-y-2">
                                <Label>Cost (₹)</Label>
                                <Input name="cost" type="number" step="0.01" defaultValue={log.cost} required />
                            </div>
                        </div>

                        {log.type === 'FUEL' ? (
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Liters</Label>
                                    <Input name="liters" type="number" step="0.01" defaultValue={log.liters} required />
                                </div>
                                <div className="space-y-2">
                                    <Label>Price/L</Label>
                                    <Input name="price_per_liter" type="number" step="0.01" defaultValue={log.price_per_liter} required />
                                </div>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <Label>Service Type</Label>
                                <Input name="service_type" defaultValue={log.service_type} required />
                            </div>
                        )}

                        <div className="space-y-2">
                            <Label>Notes</Label>
                            <Textarea name="notes" defaultValue={log.notes} placeholder="Optional notes..." />
                        </div>
                    </form>
                )}

                <DialogFooter className="flex-row justify-between sm:justify-between items-center bg-muted/30 -mx-6 -mb-6 p-4 mt-2">
                    {isEditing ? (
                        <div className="flex w-full gap-2">
                            <Button type="button" variant="outline" className="flex-1" onClick={() => setIsEditing(false)}>Cancel</Button>
                            <Button type="submit" form="edit-form" className="flex-1" disabled={isPending}>
                                Save Changes
                            </Button>
                        </div>
                    ) : (
                        <>
                            {/* Placeholder for Delete Logic if needed */}
                            <div />
                            {isLatest && (
                                <Button onClick={() => setIsEditing(true)} variant="secondary" className="gap-2">
                                    <Edit2 className="h-4 w-4" />
                                    Edit Record
                                </Button>
                            )}
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
    )
}
