'use client'

import { deleteServiceSchedule, completeServiceSchedule } from '@/app/reminders/actions'
import { AddServiceDialog } from './add-service-dialog'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Badge } from '@/components/ui/badge'
import { Trash2, CheckCircle2 } from 'lucide-react'
import { useTransition } from 'react'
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

interface ServiceListProps {
    vehicleId: string
    currentOdometer: number
    schedules: any[]
}

export function ServiceList({ vehicleId, currentOdometer, schedules }: ServiceListProps) {
    const [isPending, startTransition] = useTransition()

    const handleDelete = (id: string) => {
        startTransition(async () => {
            await deleteServiceSchedule(id, vehicleId)
        })
    }

    const handleComplete = (id: string, type: string) => {
        startTransition(async () => {
            await completeServiceSchedule(id, vehicleId, currentOdometer, type)
        })
    }

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-lg font-medium">Service Schedules</CardTitle>
                <AddServiceDialog vehicleId={vehicleId} currentOdometer={currentOdometer} />
            </CardHeader>
            <CardContent className="grid gap-6">
                {schedules.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No maintenance reminders set.</p>
                ) : (
                    schedules.map((schedule) => {
                        const nextDue = schedule.last_service_odo + schedule.interval_km
                        const distanceLeft = nextDue - currentOdometer
                        const percentage = Math.min(100, Math.max(0, ((currentOdometer - schedule.last_service_odo) / schedule.interval_km) * 100))

                        const isDue = distanceLeft <= 0
                        const isWarning = distanceLeft < 100 // Warning if < 100km left

                        return (
                            <div key={schedule.id} className="space-y-2">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <h4 className="font-semibold text-sm">{schedule.service_type}</h4>
                                        {isDue && <Badge variant="destructive" className="text-[10px] h-5 px-1.5">DUE</Badge>}
                                        {!isDue && isWarning && <Badge variant="secondary" className="text-yellow-500 bg-yellow-500/10 text-[10px] h-5 px-1.5">SOON</Badge>}
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-6 w-6 text-green-600 hover:text-green-700 hover:bg-green-100 dark:hover:bg-green-900/20" title="Mark as Done">
                                                    <CheckCircle2 className="h-4 w-4" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Complete Service?</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Mark <b>{schedule.service_type}</b> as done at <b>{currentOdometer} km</b>?
                                                        <br /><br />
                                                        This will:<br />
                                                        1. Reset the reminder.<br />
                                                        2. Add an entry to your service history.
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleComplete(schedule.id, schedule.service_type)} className="bg-green-600 hover:bg-green-700 text-white">
                                                        Confirm Done
                                                    </AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>

                                        <AlertDialog>
                                            <AlertDialogTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" title="Delete Reminder">
                                                    <Trash2 className="h-3 w-3" />
                                                </Button>
                                            </AlertDialogTrigger>
                                            <AlertDialogContent>
                                                <AlertDialogHeader>
                                                    <AlertDialogTitle>Delete Reminder?</AlertDialogTitle>
                                                    <AlertDialogDescription>
                                                        Are you sure you want to remove the reminder for <b>{schedule.service_type}</b>?
                                                    </AlertDialogDescription>
                                                </AlertDialogHeader>
                                                <AlertDialogFooter>
                                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                                    <AlertDialogAction onClick={() => handleDelete(schedule.id)}>Delete</AlertDialogAction>
                                                </AlertDialogFooter>
                                            </AlertDialogContent>
                                        </AlertDialog>
                                    </div>
                                </div>

                                <div className="flex items-center justify-between text-xs text-muted-foreground">
                                    <span>Last: {schedule.last_service_odo} km</span>
                                    <span>Next: {nextDue} km</span>
                                </div>

                                <div className="space-y-1">
                                    <Progress value={percentage} className={isDue ? "bg-destructive/20 text-destructive [&>div]:bg-destructive" : ""} />
                                    <p className={`text-xs text-right ${isDue ? "text-destructive font-bold" : "text-muted-foreground"}`}>
                                        {isDue ? `${Math.abs(distanceLeft)} km overdue` : `${distanceLeft} km remaining`}
                                    </p>
                                </div>
                            </div>
                        )
                    })
                )}
            </CardContent>
        </Card>
    )
}
