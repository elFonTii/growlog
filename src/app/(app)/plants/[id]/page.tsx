import Link from "next/link"
import { notFound } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { Button } from "@/components/ui/button"
import { PlantStatusBadge } from "@/components/plants/plant-status-badge"
import { AdvancePhaseButton } from "@/components/plants/advance-phase-button"
import { GROWTH_PHASES, type GrowthPhase } from "@/lib/constants/phases"

const PHASE_LABELS = Object.fromEntries(
  GROWTH_PHASES.map((p) => [p.value, p.label]),
) as Record<GrowthPhase, string>

const ORIGIN_LABELS: Record<"seed" | "clone", string> = {
  seed: "Semilla",
  clone: "Clon",
}

function daysSince(isoDate: string): number {
  const then = new Date(`${isoDate}T00:00:00Z`).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export default async function PlantDetailPage({ params }: { params: { id: string } }) {
  const supabase = createClient()
  const { data: plant, error } = await supabase
    .from("plants")
    .select("id, name, genetic, pot_size, description, supplier, origin, growth_phase, phase_started_at, created_at")
    .eq("id", params.id)
    .single()

  if (error || !plant) notFound()

  const phase = plant.growth_phase as GrowthPhase
  const origin = plant.origin as "seed" | "clone"
  const days = daysSince(plant.phase_started_at)

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h2 className="text-2xl font-bold">🌱 {plant.name}</h2>
        <div className="flex items-center gap-2">
          <PlantStatusBadge phase={phase} />
          <span className="text-xs text-muted-foreground">
            En {PHASE_LABELS[phase]}: {days} día{days === 1 ? "" : "s"}
          </span>
        </div>
      </header>

      <dl className="space-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Genética</dt>
          <dd>{plant.genetic}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Maceta</dt>
          <dd>{plant.pot_size}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Origen</dt>
          <dd>{ORIGIN_LABELS[origin]}</dd>
        </div>
        {plant.supplier && (
          <div>
            <dt className="text-muted-foreground">Proveedor</dt>
            <dd>{plant.supplier}</dd>
          </div>
        )}
        {plant.description && (
          <div>
            <dt className="text-muted-foreground">Descripción</dt>
            <dd className="whitespace-pre-wrap">{plant.description}</dd>
          </div>
        )}
      </dl>

      <div className="flex flex-col gap-2">
        <AdvancePhaseButton plantId={plant.id} currentPhase={phase} />
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/gallery`} />}>
          Galería
        </Button>
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/images/new`} />}>
          Foto
        </Button>
        <Button variant="ghost" render={<Link href={`/plants/${plant.id}/edit`} />}>
          Editar
        </Button>
      </div>
    </div>
  )
}
