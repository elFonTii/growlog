import Link from "next/link"
import { ArrowRight, LogOut, Sprout } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { signImagePaths } from "@/lib/images/signed-urls"
import { Button } from "@/components/ui/button"
import { PlantCard } from "@/components/plants/plant-card"
import type { GrowthPhase } from "@/lib/constants/phases"
import { GROWTH_PHASES } from "@/lib/constants/phases"

const GREETING_BY_HOUR = (h: number) =>
  h < 6 ? "Buenas noches" : h < 12 ? "Buen día" : h < 19 ? "Buenas tardes" : "Buenas noches"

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

  const today = new Date().toISOString().slice(0, 10)
  const plantIds = (plants ?? []).map((p) => p.id)

  const todayByPlant = new Map<string, string>()
  if (plantIds.length > 0) {
    const { data: imgs } = await supabase
      .from("log_images")
      .select("plant_id, storage_path, taken_at, daily_logs!inner(log_date)")
      .in("plant_id", plantIds)
      .eq("daily_logs.log_date", today)
      .order("taken_at", { ascending: false })

    for (const row of imgs ?? []) {
      if (!todayByPlant.has(row.plant_id)) {
        todayByPlant.set(row.plant_id, row.storage_path)
      }
    }
  }

  const signed = await signImagePaths(supabase, Array.from(todayByPlant.values()))

  const total = plants?.length ?? 0
  const phaseCounts = (plants ?? []).reduce<Record<GrowthPhase, number>>(
    (acc, p) => {
      const phase = p.growth_phase as GrowthPhase
      acc[phase] = (acc[phase] ?? 0) + 1
      return acc
    },
    {} as Record<GrowthPhase, number>,
  )
  const dominantPhase = (Object.entries(phaseCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ??
    null) as GrowthPhase | null
  const dominantLabel = dominantPhase
    ? GROWTH_PHASES.find((p) => p.value === dominantPhase)?.label
    : null

  const greeting = GREETING_BY_HOUR(new Date().getHours())
  const userTag = user?.email?.split("@")[0] ?? "cultivador"

  return (
    <div className="space-y-8 animate-drift-in">
      {/* — Hero strip — */}
      <section className="relative -mx-4 px-4 pt-2 pb-6 overflow-hidden">
        <div className="flex items-baseline gap-3">
          <p className="label-cap text-accent">— {greeting}</p>
          <span className="font-mono text-[0.7rem] text-muted-foreground/70">
            /{userTag}
          </span>
        </div>
        <h1 className="mt-2 font-display text-[2.6rem] leading-[1.05] tracking-tight">
          <span className="italic font-light">Tu cuarto,</span>{" "}
          <span className="font-medium">hoy</span>
          <span className="text-accent">.</span>
        </h1>

        {/* stats row */}
        <div className="mt-5 grid grid-cols-3 gap-3">
          <Stat label="plantas" value={String(total).padStart(2, "0")} />
          <Stat label="fase dominante" value={dominantLabel ?? "—"} small />
          <Stat
            label="fotoperíodo"
            value={`${new Date().toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}`}
            mono
          />
        </div>
      </section>

      {/* — Plants — */}
      <section className="space-y-3">
        <header className="flex items-end justify-between">
          <div>
            <p className="label-cap text-muted-foreground">— Specímenes activos</p>
            <h2 className="font-display italic text-xl mt-0.5">El herbario vivo</h2>
          </div>
          <span className="label-cap-sm text-muted-foreground">{total} entradas</span>
        </header>

        {!plants || plants.length === 0 ? (
          <EmptyState />
        ) : (
          <ul className="space-y-3">
            {plants.map((plant, i) => {
              const storagePath = todayByPlant.get(plant.id)
              const todayImageUrl = storagePath ? signed.get(storagePath) : undefined
              return (
                <li
                  key={plant.id}
                  style={{ animationDelay: `${i * 60}ms` }}
                  className="animate-drift-in"
                >
                  <PlantCard
                    plant={{
                      id: plant.id,
                      name: plant.name,
                      genetic: plant.genetic,
                      pot_size: plant.pot_size,
                      growth_phase: plant.growth_phase as GrowthPhase,
                      phase_started_at: plant.phase_started_at,
                    }}
                    hasImageToday={Boolean(todayImageUrl)}
                    todayImageUrl={todayImageUrl}
                  />
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* — Footer / session — */}
      <section className="pt-4">
        <div className="rule-perf h-px mb-4" aria-hidden />
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="label-cap-sm text-muted-foreground">sesión</p>
            <p className="font-mono text-xs truncate text-foreground/80">{user?.email}</p>
          </div>
          <form action="/auth/signout" method="post">
            <Button type="submit" variant="ghost" size="sm" className="gap-1.5 text-muted-foreground hover:text-destructive">
              <LogOut className="size-3.5" />
              <span className="label-cap-sm">Cerrar</span>
            </Button>
          </form>
        </div>
      </section>
    </div>
  )
}

function Stat({
  label,
  value,
  small,
  mono,
}: {
  label: string
  value: string
  small?: boolean
  mono?: boolean
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-card/60 px-3 py-2.5">
      <div className="label-cap-sm text-muted-foreground/80 mb-1 truncate">{label}</div>
      <div
        className={[
          mono ? "font-mono" : "font-display",
          small ? "text-base italic font-light" : "text-2xl tabular-nums",
          "leading-none truncate",
        ].join(" ")}
      >
        {value}
      </div>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="relative rounded-2xl border border-dashed border-border/70 bg-card/40 p-8 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,hsl(var(--accent)/0.08),transparent_60%)] pointer-events-none" />
      <div className="relative flex flex-col items-center text-center gap-4">
        <div className="size-14 rounded-full bg-accent/10 border border-accent/30 flex items-center justify-center">
          <Sprout className="size-6 text-accent animate-leaf-sway" strokeWidth={1.5} />
        </div>
        <div className="space-y-1">
          <p className="font-display text-xl italic">Página en blanco.</p>
          <p className="text-sm text-muted-foreground max-w-xs">
            Todavía no plantaste el primer specimen en tu bitácora. Empezá ahora —
            el día uno cuenta.
          </p>
        </div>
        <Button render={<Link href="/plants/new" />} className="gap-2 glow-primary h-10 px-4">
          Sembrar la primera
          <ArrowRight className="size-4" />
        </Button>
      </div>
    </div>
  )
}
