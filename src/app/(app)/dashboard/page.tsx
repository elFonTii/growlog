import Link from "next/link"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PlantCard } from "@/components/plants/plant-card"
import type { GrowthPhase } from "@/lib/constants/phases"

export default async function DashboardPage() {
  const supabase = createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { data: plants } = await supabase
    .from("plants")
    .select("id, name, genetic, pot_size, growth_phase, phase_started_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false })

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h2 className="text-2xl font-bold">Tus plantas</h2>
        {!plants || plants.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border p-6 text-center space-y-3">
            <p className="text-sm text-muted-foreground">Aún no agregaste plantas.</p>
            <Button render={<Link href="/plants/new" />}>Agregar la primera</Button>
          </div>
        ) : (
          <ul className="space-y-3">
            {plants.map((plant) => (
              <li key={plant.id}>
                <PlantCard
                  plant={{
                    id: plant.id,
                    name: plant.name,
                    genetic: plant.genetic,
                    pot_size: plant.pot_size,
                    growth_phase: plant.growth_phase as GrowthPhase,
                    phase_started_at: plant.phase_started_at,
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-2 text-sm">
        <p className="text-muted-foreground">Sesión: {user?.email}</p>
        <form action="/auth/signout" method="post">
          <Button type="submit" variant="secondary">
            Cerrar sesión
          </Button>
        </form>
      </section>
    </div>
  )
}
