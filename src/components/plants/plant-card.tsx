import Link from "next/link"
import type { GrowthPhase } from "@/lib/constants/phases"
import { PlantStatusBadge } from "./plant-status-badge"

type PlantCardProps = {
  plant: {
    id: string
    name: string
    genetic: string
    pot_size: string
    growth_phase: GrowthPhase
    phase_started_at: string
  }
}

function daysSince(isoDate: string): number {
  const then = new Date(`${isoDate}T00:00:00Z`).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export function PlantCard({ plant }: PlantCardProps) {
  const days = daysSince(plant.phase_started_at)
  return (
    <Link
      href={`/plants/${plant.id}`}
      className="block rounded-2xl border border-border bg-card p-4 hover:bg-card/80 transition"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold truncate">🌱 {plant.name}</h3>
          <p className="text-sm text-muted-foreground truncate">
            {plant.genetic} · {plant.pot_size}
          </p>
        </div>
        <PlantStatusBadge phase={plant.growth_phase} />
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        En esta fase: {days} día{days === 1 ? "" : "s"}
      </p>
    </Link>
  )
}
