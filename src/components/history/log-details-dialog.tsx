'use client'

import { format, parseISO } from 'date-fns'
import { Pencil, Trash2 } from 'lucide-react'
import { useState, useTransition, type ReactNode } from 'react'

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { FormError, FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { deleteLog, updateLog } from '@/app/logs/actions'
import { Textarea } from '@/components/ui/textarea'
import { formatMoney, formatNumber } from '@/lib/format'
import type { ActionResult, LogWithEfficiency } from '@/lib/types'
import { cn } from '@/lib/utils'
import { LOG_STYLE } from './log-style'

interface LogDetailsDialogProps {
    log: LogWithEfficiency
    onClose: () => void
}

export function LogDetailsDialog({ log, onClose }: LogDetailsDialogProps) {
    const [isEditing, setIsEditing] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [isPending, startTransition] = useTransition()

    const run = (action: () => Promise<ActionResult>) => {
        setError(null)
        startTransition(async () => {
            try {
                const result = await action()
                if (result.error) setError(result.error)
                else onClose()
            } catch {
                setError('Something went wrong. Please check your connection and try again.')
            }
        })
    }

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        const formData = new FormData(e.currentTarget)
        formData.append('id', log.id)
        formData.append('vehicle_id', log.vehicle_id)
        formData.append('type', log.type)
        run(() => updateLog(formData))
    }

    const isService = log.type === 'SERVICE'
    const { Icon, color } = LOG_STYLE[log.type]

    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent>
                <DialogHeader className="flex-row items-center gap-3">
                    <span className={cn('rounded-full p-2.5', color)}>
                        <Icon className="size-5" />
                    </span>
                    <div className="space-y-1.5">
                        <DialogTitle>{log.type === 'FUEL' ? 'Fuel' : log.service_type}</DialogTitle>
                        <DialogDescription>{format(parseISO(log.date), 'd MMMM yyyy')}</DialogDescription>
                    </div>
                </DialogHeader>

                {isEditing ? (
                    <EditForm log={log} isPending={isPending} error={error} onSubmit={handleSubmit} onCancel={() => setIsEditing(false)} />
                ) : (
                    <>
                        <dl className="grid grid-cols-2 gap-4 rounded-lg bg-muted p-4">
                            <Detail label="Cost">{formatMoney(log.cost ?? 0)}</Detail>
                            {log.odometer_reading !== null && <Detail label="Odometer">{formatNumber(log.odometer_reading)} km</Detail>}
                            {log.type === 'FUEL' && (
                                <>
                                    <Detail label="Volume">{formatNumber(log.liters ?? 0)} L</Detail>
                                    <Detail label="Price per litre">{formatMoney(log.price_per_liter ?? 0)}</Detail>
                                    <Detail label="Mileage" className="col-span-2">
                                        {log.efficiency !== null
                                            ? `${log.efficiency.toFixed(2)} km/L`
                                            : log.missed_fill
                                                ? 'Not measured, because a fill-up before this was missed'
                                                : log.is_full_tank
                                                    ? 'Needs an earlier full tank'
                                                    : 'Partial fill, counted in the next full tank'}
                                    </Detail>
                                </>
                            )}
                            {log.notes && <Detail label="Notes" className="col-span-2">{log.notes}</Detail>}
                        </dl>

                        <FormError>{error}</FormError>
                        <div className="grid grid-cols-2 gap-3">
                            <AlertDialog>
                                <AlertDialogTrigger asChild>
                                    <Button variant="outline" className="text-destructive hover:text-destructive" disabled={isPending}>
                                        <Trash2 />
                                        Delete
                                    </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                    <AlertDialogHeader>
                                        <AlertDialogTitle>Delete this log?</AlertDialogTitle>
                                        <AlertDialogDescription>
                                            This can&apos;t be undone. Mileage and totals will be recalculated.
                                            {isService && ' The service reminder stays as it is now.'}
                                        </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                                        <AlertDialogAction variant="destructive" onClick={() => run(() => deleteLog(log.id, log.vehicle_id))}>
                                            Delete
                                        </AlertDialogAction>
                                    </AlertDialogFooter>
                                </AlertDialogContent>
                            </AlertDialog>
                            <Button variant="outline" onClick={() => setIsEditing(true)} disabled={isPending}>
                                <Pencil />
                                Edit
                            </Button>
                        </div>
                    </>
                )}
            </DialogContent>
        </Dialog>
    )
}

function Detail({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
    return (
        <div className={className}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-medium">{children}</dd>
        </div>
    )
}

interface EditFormProps {
    log: LogWithEfficiency
    isPending: boolean
    error: string | null
    onSubmit: (event: React.FormEvent<HTMLFormElement>) => void
    onCancel: () => void
}

function EditForm({ log, isPending, error, onSubmit, onCancel }: EditFormProps) {
    return (
        <form onSubmit={onSubmit} className="grid gap-4">
            {log.type !== 'FUEL' && (
                <FormField label={log.type === 'SERVICE' ? 'Service' : 'What for'} htmlFor="edit_service">
                    <Input id="edit_service" name="service_type" defaultValue={log.service_type ?? ''} required />
                </FormField>
            )}
            <div className="grid grid-cols-2 gap-3">
                <FormField label="Cost (₹)" htmlFor="edit_cost">
                    <Input id="edit_cost" name="cost" type="number" inputMode="decimal" min="0" step="0.01" defaultValue={log.cost ?? 0} required />
                </FormField>
                {log.type !== 'EXPENSE' && (
                    <FormField label="Odometer (km)" htmlFor="edit_odometer">
                        <Input id="edit_odometer" name="odometer_reading" type="number" inputMode="decimal" min="0" step="0.1" defaultValue={log.odometer_reading ?? undefined} required />
                    </FormField>
                )}
                {log.type === 'FUEL' && (
                    <>
                        <FormField label="Litres" htmlFor="edit_liters">
                            <Input id="edit_liters" name="liters" type="number" inputMode="decimal" min="0.01" step="0.01" defaultValue={log.liters ?? undefined} required />
                        </FormField>
                        <FormField label="Price per litre (₹)" htmlFor="edit_price">
                            <Input id="edit_price" name="price_per_liter" type="number" inputMode="decimal" min="0.01" step="0.01" defaultValue={log.price_per_liter ?? undefined} required />
                        </FormField>
                    </>
                )}
            </div>
            <FormField label="Date" htmlFor="edit_date">
                <Input id="edit_date" name="date" type="date" defaultValue={log.date} required />
            </FormField>
            {log.type === 'FUEL' && (
                <div className="grid gap-1 sm:gap-3">
                    <label htmlFor="edit_full_tank" className="flex min-h-11 items-center gap-3 text-sm sm:min-h-0">
                        <Checkbox id="edit_full_tank" name="is_full_tank" defaultChecked={!!log.is_full_tank} className="size-5" />
                        Filled to the top
                    </label>
                    <label htmlFor="edit_missed_fill" className="flex min-h-11 items-center gap-3 text-sm sm:min-h-0">
                        <Checkbox id="edit_missed_fill" name="missed_fill" defaultChecked={log.missed_fill} className="size-5" />
                        I missed logging a fill-up before this
                    </label>
                </div>
            )}
            <FormField label="Notes" htmlFor="edit_notes">
                <Textarea id="edit_notes" name="notes" defaultValue={log.notes ?? ''} placeholder="Optional" />
            </FormField>
            <FormError>{error}</FormError>
            <div className="grid grid-cols-2 gap-3">
                <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
                <Button type="submit" disabled={isPending}>Save changes</Button>
            </div>
        </form>
    )
}
