'use client'

import { format, parseISO } from 'date-fns'
import { AlertTriangle, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { deleteServiceSchedule } from '@/app/reminders/actions'
import { FormError } from '@/components/form-field'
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
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatNumber } from '@/lib/format'
import { describeDue, dueServices } from '@/lib/services'
import type { DueService, ServiceSchedule } from '@/lib/types'
import { cn } from '@/lib/utils'
import { AddServiceDialog } from './add-service-dialog'
import { CompleteServiceDialog } from './complete-service-dialog'

interface ServiceListProps {
    vehicleId: string
    currentOdometer: number
    schedules: ServiceSchedule[]
}

const STATUS = {
    overdue: { text: 'text-destructive', bar: 'bg-destructive/20 [&>div]:bg-destructive' },
    soon: { text: 'text-yellow-500', bar: 'bg-yellow-500/20 [&>div]:bg-yellow-500' },
    ok: { text: 'text-muted-foreground', bar: '' },
}

export function ServiceList({ vehicleId, currentOdometer, schedules }: ServiceListProps) {
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)

    const handleDelete = (id: string) => {
        setError(null)
        startTransition(async () => {
            try {
                const result = await deleteServiceSchedule(id, vehicleId)
                if (result.error) setError(result.error)
            } catch {
                setError('Failed to delete. Please check your connection and try again.')
            }
        })
    }

    return (
        <Card className="gap-4 py-5">
            <CardHeader className="flex items-center justify-between px-5">
                <CardTitle>Reminders</CardTitle>
                <AddServiceDialog vehicleId={vehicleId} currentOdometer={currentOdometer} />
            </CardHeader>
            <CardContent className={cn('space-y-5 px-5', isPending && 'opacity-50')}>
                <FormError>{error}</FormError>
                {schedules.length === 0 && (
                    <p className="text-sm text-muted-foreground">No reminders yet. Add one for oil, chain lube or insurance.</p>
                )}
                {dueServices(schedules, currentOdometer).map((service) => (
                    <ServiceRow key={service.id} service={service} currentOdometer={currentOdometer} onDelete={() => handleDelete(service.id)} />
                ))}
            </CardContent>
        </Card>
    )
}

const formatDate = (date: string) => format(parseISO(date), 'd MMM yyyy')

function ServiceRow({ service, currentOdometer, onDelete }: { service: DueService; currentOdometer: number; onDelete: () => void }) {
    const status = STATUS[service.status]
    const due = describeDue(service, formatNumber)
    const last = service.interval_km !== null
        ? `${formatNumber(service.last_service_odo ?? 0)} km`
        : service.last_service_date && formatDate(service.last_service_date)
    const target = [
        service.interval_km !== null && `at ${formatNumber((service.last_service_odo ?? 0) + service.interval_km)} km`,
        service.due_date && `on ${formatDate(service.due_date)}`,
    ].filter(Boolean)

    return (
        <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                    <h3 className="truncate font-medium">{service.service_type}</h3>
                    {last && <p className="text-xs text-muted-foreground">Last {last}</p>}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    <CompleteServiceDialog schedule={service} currentOdometer={currentOdometer} />
                    <AlertDialog>
                        <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" aria-label={`Delete ${service.service_type} reminder`}>
                                <Trash2 />
                            </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                            <AlertDialogHeader>
                                <AlertDialogTitle>Delete this reminder?</AlertDialogTitle>
                                <AlertDialogDescription>
                                    You&apos;ll stop being reminded about {service.service_type}. Your service history stays.
                                </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                                <AlertDialogCancel>Cancel</AlertDialogCancel>
                                <AlertDialogAction variant="destructive" onClick={onDelete}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                        </AlertDialogContent>
                    </AlertDialog>
                </div>
            </div>
            <Progress value={service.progress} className={status.bar} aria-label={`${service.service_type} reminder progress`} />
            {/* Wraps as a whole, so a reminder with both a distance and a date gets a second line */}
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-sm">
                <p className={cn('flex items-center gap-1.5', status.text)}>
                    {service.status !== 'ok' && <AlertTriangle className="size-3.5 shrink-0" />}
                    {due.charAt(0).toUpperCase() + due.slice(1)}
                </p>
                <p className="text-xs text-muted-foreground">{target.join(' or ')}</p>
            </div>
        </div>
    )
}
