'use client'

import { AlertTriangle, Bike, Car, MoreVertical, Trash2, Wrench } from 'lucide-react'
import Link from 'next/link'
import { useState, useTransition } from 'react'
import { deleteVehicle } from '@/app/vehicles/actions'
import { FormError } from '@/components/form-field'
import { AddFuelDialog } from '@/components/fuel/add-fuel-dialog'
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
import { Card } from '@/components/ui/card'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { formatMoney, formatNumber } from '@/lib/format'
import { describeDue } from '@/lib/services'
import type { VehicleSummary } from '@/lib/types'
import { cn } from '@/lib/utils'

export function VehicleCard({ summary }: { summary: VehicleSummary }) {
    const { vehicle, avgMileage, monthCost, lastPrice, usualGap, nextService } = summary
    const [isPending, startTransition] = useTransition()
    const [error, setError] = useState<string | null>(null)

    const handleDelete = () => {
        setError(null)
        startTransition(async () => {
            try {
                const result = await deleteVehicle(vehicle.id)
                if (result.error) setError(result.error)
            } catch {
                setError('Failed to delete. Please check your connection and try again.')
            }
        })
    }

    const Icon = vehicle.type === 'Car' ? Car : Bike
    const subtitle = [[vehicle.make, vehicle.model].filter(Boolean).join(' '), `${formatNumber(vehicle.current_odometer)} km`]
        .filter(Boolean)
        .join(' · ')

    return (
        // The link covers the whole card; anything clickable on top of it opts back in with `relative`
        <Card className={cn('relative gap-5 p-5 transition-colors hover:border-primary/50', isPending && 'opacity-50')}>
            <div className="flex items-start gap-3">
                <div className="rounded-full bg-primary/10 p-2.5">
                    <Icon className="size-6 text-primary" />
                </div>
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-lg leading-tight font-semibold">
                        <Link href={`/vehicles/${vehicle.id}`} className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50">
                            {vehicle.name}
                        </Link>
                    </h3>
                    <p className="truncate text-sm text-muted-foreground">{subtitle}</p>
                </div>
                <AlertDialog>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="relative -mt-2 -mr-2 text-muted-foreground" aria-label={`Options for ${vehicle.name}`}>
                                <MoreVertical />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <AlertDialogTrigger asChild>
                                <DropdownMenuItem variant="destructive" className="py-2.5 sm:py-1.5" onSelect={(e) => e.preventDefault()}>
                                    <Trash2 />
                                    Delete vehicle
                                </DropdownMenuItem>
                            </AlertDialogTrigger>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Delete {vehicle.name}?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This permanently deletes the vehicle with all its logs and reminders.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDelete} variant="destructive">Delete</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>

            <dl className="grid grid-cols-2 gap-3">
                <div className="flex flex-col-reverse">
                    <dt className="text-xs text-muted-foreground">
                        {avgMileage === null ? 'Needs two full tanks' : 'Average mileage'}
                    </dt>
                    <dd className="text-2xl font-semibold">
                        <span>{avgMileage?.toFixed(1) ?? '–'}</span>{' '}
                        <span className="text-sm font-normal text-muted-foreground">km/L</span>
                    </dd>
                </div>
                <div className="flex flex-col-reverse">
                    <dt className="text-xs text-muted-foreground">Spent this month</dt>
                    <dd className="text-2xl font-semibold">{formatMoney(monthCost)}</dd>
                </div>
            </dl>

            {nextService && (
                <p className={cn('flex items-center gap-2 text-sm text-muted-foreground', nextService.status === 'overdue' && 'text-destructive', nextService.status === 'soon' && 'text-yellow-500')}>
                    {nextService.status === 'ok' ? <Wrench className="size-4 shrink-0" /> : <AlertTriangle className="size-4 shrink-0" />}
                    <span className="truncate">{`${nextService.service_type} ${describeDue(nextService, formatNumber)}`}</span>
                </p>
            )}

            <FormError>{error}</FormError>
            <AddFuelDialog
                vehicleId={vehicle.id}
                vehicleName={vehicle.name}
                currentOdometer={vehicle.current_odometer}
                lastPrice={lastPrice}
                usualGap={usualGap}
                className="relative mt-auto h-12 w-full sm:h-10"
            />
        </Card>
    )
}
