import { redirect } from 'next/navigation'
import { getVehicleDetails, getVehicleLogs, getVehicleStats } from '@/app/fuel/actions'
import { getServiceSchedules } from '@/app/reminders/actions'
import { AddFuelDialog } from '@/components/fuel/add-fuel-dialog'
import { ServiceList } from '@/components/reminders/service-list'
import { HistoryList } from '@/components/history/history-list'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Car, Bike, Calendar, Fuel, TrendingUp } from 'lucide-react'
import Link from 'next/link'
import { format } from 'date-fns'

interface PageProps {
    params: Promise<{ id: string }>
}

export default async function VehicleDetailsPage({ params }: PageProps) {
    const { id } = await params
    const vehicle = await getVehicleDetails(id)
    const logs = await getVehicleLogs(id)
    const stats = await getVehicleStats(id)
    const schedules = await getServiceSchedules(id)

    if (!vehicle) {
        redirect('/')
    }

    const Icon = vehicle.type === 'Car' ? Car : Bike

    return (
        <div className="min-h-screen bg-background p-4 sm:p-8">
            <div className="max-w-4xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex flex-col gap-4">
                    <Link href="/" className="text-sm text-muted-foreground hover:text-primary flex items-center gap-1 transition-colors">
                        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
                    </Link>
                    <div className="flex justify-between items-start">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-primary/10 rounded-full">
                                <Icon className="h-8 w-8 text-primary" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-bold tracking-tight">{vehicle.name}</h1>
                                <p className="text-muted-foreground">{vehicle.make} {vehicle.model} • {vehicle.current_odometer} km</p>
                            </div>
                        </div>
                        <AddFuelDialog vehicleId={vehicle.id} currentOdometer={vehicle.current_odometer} />
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid gap-4 md:grid-cols-4">
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Avg Mileage</CardTitle>
                            <TrendingUp className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.avgMileage.toFixed(1)} <span className="text-xs font-normal text-muted-foreground">km/L</span></div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Spent</CardTitle>
                            <span className="text-xs text-muted-foreground">All time</span>
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">₹{stats.totalCost.toLocaleString()}</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Total Fuel</CardTitle>
                            <Fuel className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.totalLiters.toFixed(1)} L</div>
                        </CardContent>
                    </Card>
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium">Last Log</CardTitle>
                            <Calendar className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-2xl font-bold">{stats.lastLogDate ? format(new Date(stats.lastLogDate), 'MMM d') : '-'}</div>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-8 md:grid-cols-3">
                    {/* Main Content (History) */}
                    <div className="md:col-span-2 space-y-6">
                        <HistoryList logs={logs} />
                    </div>

                    {/* Sidebar (Service Reminders) */}
                    <div className="space-y-6">
                        <ServiceList
                            vehicleId={vehicle.id}
                            currentOdometer={vehicle.current_odometer}
                            schedules={schedules}
                        />
                    </div>
                </div>
            </div>
        </div>
    )
}
