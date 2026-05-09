import Link from "next/link"
import { ArrowUpRight } from "lucide-react"
import type { GrowthPhase } from "@/lib/constants/phases"
import { GROWTH_PHASES } from "@/lib/constants/phases"
import { PHASE_ORDER } from "@/lib/plants/phases"

type PlantCardProps = {
  plant: {
    id: string
    name: string
    genetic: string
    pot_size: string
    growth_phase: GrowthPhase
    phase_started_at: string
  }
  hasImageToday?: boolean
  todayImageUrl?: string
}

const PHASE_LABEL: Record<GrowthPhase, string> = Object.fromEntries(
  GROWTH_PHASES.map((p) => [p.value, p.label]),
) as Record<GrowthPhase, string>

function daysSince(isoDate: string): number {
  const then = new Date(`${isoDate}T00:00:00Z`).getTime()
  const now = Date.now()
  return Math.max(0, Math.floor((now - then) / 86_400_000))
}

export function PlantCard({ plant, hasImageToday, todayImageUrl }: PlantCardProps) {
  const days = daysSince(plant.phase_started_at)
  const phaseIdx = PHASE_ORDER.indexOf(plant.growth_phase)

  return (
    <Link
      href={`/plants/${plant.id}`}
      className="group/card block relative rounded-2xl border border-border/70 bg-card overflow-hidden hover:border-accent/40 transition-colors"
    >
      {/* specimen tag corner */}
      <div className="absolute top-0 right-0 size-14 bg-[radial-gradient(circle_at_top_right,hsl(var(--accent)/0.18),transparent_70%)] pointer-events-none" />

      {/* taxonomic header */}
      <div className="flex items-center justify-between px-5 pt-4 pb-2">
        <span className="label-cap-sm text-muted-foreground">
          № {plant.id.slice(0, 4).toUpperCase()} · {plant.pot_size}
        </span>
        <div className="flex items-center gap-3">
          {hasImageToday === false && (
            <span className="inline-flex items-center gap-1 text-[0.65rem] uppercase tracking-wider text-yellow-400/80">
              <span className="size-1.5 rounded-full bg-yellow-400/80" aria-hidden />
              Sin foto hoy
            </span>
          )}
          <span className="label-cap-sm text-accent flex items-center gap-1">
            {PHASE_LABEL[plant.growth_phase]}
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
          </span>
        </div>
      </div>

      <div className="rule-dotted h-px mx-5" aria-hidden />

      {/* main content */}
      <div className="px-5 py-4 flex items-end justify-between gap-4">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-2xl leading-tight tracking-tight truncate">
            <span className="italic font-light">{plant.name}</span>
          </h3>
          <p className="font-mono text-xs text-muted-foreground mt-1 truncate">
            {plant.genetic}
          </p>
        </div>

        {/* big day count */}
        <div className="text-right shrink-0">
          <div className="font-display text-4xl leading-none tabular-nums">
            {String(days).padStart(2, "0")}
          </div>
          <div className="label-cap-sm text-muted-foreground mt-1">
            {days === 1 ? "día" : "días"}
          </div>
        </div>
      </div>

      {/* phase ladder */}
      <div className="px-5 pb-4">
        <div className="flex items-center gap-1.5">
          {PHASE_ORDER.map((p, i) => {
            const reached = i <= phaseIdx
            const current = i === phaseIdx
            return (
              <div
                key={p}
                className={[
                  "h-1 flex-1 rounded-full transition-colors",
                  current
                    ? "bg-accent"
                    : reached
                    ? "bg-primary/70"
                    : "bg-border/60",
                ].join(" ")}
                aria-hidden
              />
            )
          })}
        </div>
      </div>

      {todayImageUrl ? (
        <div className="absolute bottom-3 right-3 size-12 rounded-lg overflow-hidden border border-border/70 bg-muted/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={todayImageUrl}
            alt="Foto de hoy"
            className="w-full h-full object-cover"
            loading="lazy"
          />
        </div>
      ) : (
        <div className="absolute bottom-3 right-3 size-8 rounded-full border border-border/70 bg-background/60 flex items-center justify-center opacity-0 -translate-x-1 group-hover/card:opacity-100 group-hover/card:translate-x-0 transition-all">
          <ArrowUpRight className="size-4 text-accent" aria-hidden />
        </div>
      )}
    </Link>
  )
}
