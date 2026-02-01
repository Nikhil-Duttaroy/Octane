'use client'

import { deleteVehicle } from '@/app/vehicles/actions'
import { Button } from '@/components/ui/button'
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from '@/components/ui/card'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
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
} from "@/components/ui/alert-dialog"
import { Car, Bike, MoreVertical, Trash2, Gauge } from 'lucide-react'
import { useState, useTransition } from 'react'
import { cn } from '@/lib/utils'
import Link from 'next/link'

interface VehicleProps {
    vehicle: {
        id: string
        name: string
        type: string
        make: string | null
        model: string | null
        current_odometer: number
    }
}

export function VehicleCard({ vehicle }: VehicleProps) {
    const [isPending, startTransition] = useTransition()

    const handleDelete = () => {
        startTransition(async () => {
            await deleteVehicle(vehicle.id)
        })
    }

    const Icon = vehicle.type === 'Car' ? Car : Bike

    return (
        <Card className={cn("relative overflow-hidden transition-all hover:border-primary/50 group", isPending && "opacity-50")}>
            <Link href={`/vehicles/${vehicle.id}`} className="absolute inset-0 z-0">
                <span className="sr-only">View {vehicle.name}</span>
            </Link>

            <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2 relative z-10 pointer-events-none">
                <div className="flex items-center gap-2">
                    <div className="p-2 bg-primary/10 rounded-full">
                        <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <CardTitle className="text-base font-bold">{vehicle.name}</CardTitle>
                        <p className="text-xs text-muted-foreground">{vehicle.make} {vehicle.model}</p>
                    </div>
                </div>
                <AlertDialog>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="-mr-2 h-8 w-8 text-muted-foreground pointer-events-auto" title="More Options">
                                <MoreVertical className="h-4 w-4" />
                                <span className="sr-only">Open menu</span>
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <AlertDialogTrigger asChild>
                                <DropdownMenuItem onSelect={(e) => e.preventDefault()} className="text-destructive focus:text-destructive">
                                    <Trash2 className="mr-2 h-4 w-4" />
                                    Delete
                                </DropdownMenuItem>
                            </AlertDialogTrigger>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Delete Vehicle?</AlertDialogTitle>
                            <AlertDialogDescription>
                                This action cannot be undone. This will permanently delete <b>{vehicle.name}</b> and all its fuel logs.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                                Delete
                            </AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </CardHeader>
            <CardContent className="relative z-0 pointer-events-none">
                <div className="mt-2 flex items-center space-x-2 text-sm text-muted-foreground">
                    <Gauge className="h-4 w-4" />
                    <span>{vehicle.current_odometer.toLocaleString()} km</span>
                </div>
            </CardContent>

            {/* Decorative gradient */}
            <div className="absolute top-0 right-0 -mt-4 -mr-4 h-16 w-16 rounded-full bg-primary/5 blur-xl z-0" />
        </Card>
    )
}
