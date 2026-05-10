import { notFound, redirect } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { LogQuickForm } from "@/components/log/log-quick-form"
import { PlantStatusBadge } from "@/components/plants/plant-status-badge"
import type { GrowthPhase } from "@/lib/constants/phases"

export default async function RegistrarPage({
  searchParams,
}: {
  searchParams: { plant?: string }
}) {
  const supabase = createClient()
  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) notFound()
  const userId = userResult.user.id

  const { data: plants } = await supabase
    .from("plants")
    .select("id, name, genetic, growth_phase")
    .eq("is_active", true)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })

  if (!plants || plants.length === 0) notFound()

  // Single active plant — skip the picker
  if (plants.length === 1 && !searchParams.plant) {
    redirect(`/log/new?plant=${plants[0].id}`)
  }

  // Plant selected — render quick form
  if (searchParams.plant) {
    const plant = plants.find((p) => p.id === searchParams.plant)
    if (!plant) notFound()

    return (
      <div className="space-y-6 animate-drift-in">
        <Link
          href="/log/new"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Cambiar planta
        </Link>

        <header className="space-y-1">
          <p className="label-cap text-accent">— Registrar</p>
          <h1 className="font-display text-3xl italic">{plant.name}</h1>
          <p className="text-sm text-muted-foreground">{plant.genetic}</p>
        </header>

        <LogQuickForm plantId={plant.id} userId={userId} />
      </div>
    )
  }

  // Plant picker
  return (
    <div className="space-y-6 animate-drift-in">
      <header className="space-y-1">
        <p className="label-cap text-accent">— Registrar</p>
        <h1 className="font-display text-3xl italic">¿Cuál planta?</h1>
      </header>

      <ul className="space-y-3">
        {plants.map((plant) => (
          <li key={plant.id}>
            <Link
              href={`/log/new?plant=${plant.id}`}
              className="flex items-center justify-between rounded-2xl border border-border/60 bg-card/60 px-4 py-3 hover:border-accent/50 hover:bg-card transition-colors"
            >
              <div className="min-w-0">
                <p className="font-medium truncate">{plant.name}</p>
                <p className="text-sm text-muted-foreground truncate">{plant.genetic}</p>
              </div>
              <PlantStatusBadge phase={plant.growth_phase as GrowthPhase} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
