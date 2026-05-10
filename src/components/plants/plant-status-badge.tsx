import type { GrowthPhase } from "@/lib/constants/phases"
import { GROWTH_PHASES } from "@/lib/constants/phases"

const PHASE_CLASSES: Record<GrowthPhase, string> = {
  seedling:   "bg-accent/15 text-accent border-accent/30",
  vegetative: "bg-primary/15 text-primary border-primary/30",
  flowering:  "bg-accent/20 text-accent border-accent/40",
  curing:     "bg-muted text-muted-foreground border-border",
  harvested:  "bg-muted text-muted-foreground border-border",
}

const LABELS: Record<GrowthPhase, string> = Object.fromEntries(
  GROWTH_PHASES.map((p) => [p.value, p.label]),
) as Record<GrowthPhase, string>

export function PlantStatusBadge({ phase }: { phase: GrowthPhase }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border label-cap-sm ${PHASE_CLASSES[phase]}`}
    >
      <span className="size-1.5 rounded-full bg-current opacity-80" aria-hidden />
      {LABELS[phase]}
    </span>
  )
}
