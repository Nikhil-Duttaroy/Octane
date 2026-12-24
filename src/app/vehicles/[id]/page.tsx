import { redirect } from 'next/navigation'
import { ArrowLeft, Bike, Car } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { getVehicleDetails, getVehicleLogs, getVehicleStats } from '@/app/fuel/actions'
import { getServiceSchedules } from '@/app/reminders/actions'
import { AddExpenseDialog } from '@/components/expenses/add-expense-dialog'
import { AddFuelDialog } from '@/components/fuel/add-fuel-dialog'
import { MileageChart } from '@/components/fuel/mileage-chart'
import { HistoryList } from '@/components/history/history-list'
import { ServiceList } from '@/components/reminders/service-list'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatMoney, formatNumber } from '@/lib/format'
import { mileageTrend } from '@/lib/fuel'

interface PageProps {
    params: Promise<{ id: string }>
}

export default async function VehicleDetailsPage({ params }: PageProps) {
    const { id } = await params
    const vehicle = await getVehicleDetails(id)

    if (!vehicle) {
        redirect('/')
    }

    const [logs, stats, schedules] = await Promise.all([
        getVehicleLogs(id),
        getVehicleStats(id),
        getServiceSchedules(id),
    ])

    const Icon = vehicle.type === 'Car' ? Car : Bike
    const notFuel = [
        stats.serviceCost > 0 && `${formatMoney(stats.serviceCost)} service`,
        stats.expenseCost > 0 && `${formatMoney(stats.expenseCost)} other`,
    ].filter(Boolean)
    const makeAndModel = [vehicle.make, vehicle.model].filter(Boolean).join(' ')

    return (
        <div className="mx-auto min-h-screen max-w-5xl space-y-4 p-4 sm:space-y-6 sm:p-8">
            <Link href="/" className="-mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground">
                <ArrowLeft className="size-4" /> Vehicles
            </Link>

            <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="rounded-full bg-primary/10 p-3">
                        <Icon className="size-7 text-primary" />
                    </div>
                    <div className="min-w-0">
                        <h1 className="truncate text-2xl font-semibold tracking-tight">{vehicle.name}</h1>
                        <p className="truncate text-sm text-muted-foreground">
                            {[makeAndModel, `${formatNumber(vehicle.current_odometer)} km`].filter(Boolean).join(' · ')}
                        </p>
                    </div>
                </div>
                <div className="flex gap-3">
                    <AddExpenseDialog vehicleId={vehicle.id} vehicleName={vehicle.name} className="h-12 sm:h-10" />
                    <AddFuelDialog
                        vehicleId={vehicle.id}
                        vehicleName={vehicle.name}
                        currentOdometer={vehicle.current_odometer}
                        lastPrice={stats.lastPrice}
                        usualGap={stats.usualGap}
                        className="h-12 flex-1 sm:h-10"
                    />
                </div>
            </header>

            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-4">
                <Stat label="Average mileage" value={stats.avgMileage?.toFixed(1) ?? '–'} unit="km/L" note={stats.avgMileage === null && 'Needs two full tanks'} />
                <Stat label="Total spent" value={formatMoney(stats.totalCost)} note={notFuel.join(' · ')} />
                <Stat label="Cost per km" value={stats.costPerKm === null ? '–' : `₹${stats.costPerKm.toFixed(2)}`} note={stats.costPerKm === null ? 'After 500 km of logs' : 'Everything included'} />
                <Stat label="Fuel used" value={stats.totalLiters.toFixed(1)} unit="L" />
            </dl>

            {/* Phones: chart, service, history. Wider: service sits beside the other two. */}
            <div className="grid items-start gap-4 md:grid-cols-3 md:gap-6">
                <Card className="gap-4 py-5 md:col-span-2">
                    <CardHeader className="px-5">
                        <CardTitle>Mileage per full tank (km/L)</CardTitle>
                    </CardHeader>
                    <CardContent className="px-5">
                        <MileageChart trend={mileageTrend(logs)} average={stats.avgMileage} />
                    </CardContent>
                </Card>
                <div className="md:row-span-2">
                    <ServiceList vehicleId={vehicle.id} currentOdometer={vehicle.current_odometer} schedules={schedules} />
                </div>
                <div className="md:col-span-2">
                    <HistoryList vehicleId={vehicle.id} logs={logs} />
                </div>
            </div>
        </div>
    )
}

function Stat({ label, value, unit, note }: { label: string; value: string; unit?: string; note?: ReactNode }) {
    return (
        <div className="bg-card p-4">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 text-xl font-semibold sm:text-2xl">
                {value} {unit && <span className="text-sm font-normal text-muted-foreground">{unit}</span>}
                {note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}
            </dd>
        </div>
    )
}
