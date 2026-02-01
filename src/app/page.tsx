import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { getVehicles } from './vehicles/actions'
import { AddVehicleDialog } from '@/components/vehicles/add-vehicle-dialog'
import { VehicleCard } from '@/components/vehicles/vehicle-card'

export default async function Dashboard() {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const vehicles = await getVehicles()

  return (
    <div className="min-h-screen bg-background p-4 sm:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Dashboard</h1>
            <p className="text-muted-foreground">Welcome back, {user.email}</p>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <AddVehicleDialog />
            <form action="/auth/signout" method="post">
              <Button variant="outline" className="w-full sm:w-auto">Sign Out</Button>
            </form>
          </div>
        </header>

        <main>
          {vehicles.length === 0 ? (
            <div className="text-center py-12 border-2 border-dashed border-border rounded-xl bg-card/50">
              <h3 className="text-lg font-semibold text-foreground">No vehicles found</h3>
              <p className="text-muted-foreground mb-6">Add your first vehicle to start tracking fuel.</p>
              <AddVehicleDialog />
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {vehicles.map((vehicle) => (
                <VehicleCard key={vehicle.id} vehicle={vehicle} />
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
