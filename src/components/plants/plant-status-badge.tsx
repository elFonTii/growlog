import type { GrowthPhase } from "@/lib/constants/phases"
import { GROWTH_PHASES } from "@/lib/constants/phases"

const PHASE_CLASSES: Record<GrowthPhase, string> = {
  seedling:   "bg-accent/20 text-accent",
  vegetative: "bg-primary/20 text-primary",
  flowering:  "bg-accent/30 text-accent",
  curing:     "bg-muted text-muted-foreground",
  harvested:  "bg-muted text-muted-foreground",
}

const LABELS: Record<GrowthPhase, string> = Object.fromEntries(
  GROWTH_PHASES.map((p) => [p.value, p.label]),
) as Record<GrowthPhase, string>

export function PlantStatusBadge({ phase }: { phase: GrowthPhase }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${PHASE_CLASSES[phase]}`}
    >
      {LABELS[phase]}
    </span>
  )
}
