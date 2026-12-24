import { createClient } from '@/lib/supabase/server'
import { requireUser } from '@/lib/supabase/auth'
import { AddVehicleDialog } from '@/components/vehicles/add-vehicle-dialog'
import { VehicleCard } from '@/components/vehicles/vehicle-card'
import { UserMenu } from '@/components/user-menu'
import { getVehicleSummaries } from './vehicles/actions'

export default async function Dashboard() {
  const supabase = await createClient()
  const user = await requireUser(supabase)
  const summaries = await getVehicleSummaries()

  return (
    <div className="mx-auto min-h-screen max-w-4xl space-y-6 p-4 sm:space-y-8 sm:p-8">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- a 1 KB SVG needs no optimising */}
          <img src="/icon.svg" alt="" className="size-9 rounded-lg border" />
          <h1 className="text-xl font-semibold tracking-tight">Octane</h1>
        </div>
        <UserMenu email={user.email ?? ''} />
      </header>

      <main>
        {summaries.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed bg-card/50 px-6 py-12 text-center">
            <h2 className="text-lg font-semibold">No vehicles yet</h2>
            <p className="mb-6 text-muted-foreground">Add your first vehicle to start tracking fuel.</p>
            <AddVehicleDialog />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Your vehicles</h2>
              <AddVehicleDialog variant="outline" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {summaries.map((summary) => (
                <VehicleCard key={summary.vehicle.id} summary={summary} />
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
