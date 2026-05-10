import Link from "next/link"
import { createClient } from "@/lib/supabase/server"

const FIELD_LABELS: Record<string, string> = {
  watered: "Riego",
  water_ml: "ml de agua",
  water_type: "Tipo de agua",
  notes: "Notas",
  overall_status: "Estado general",
  deficiencies: "Deficiencias",
  excesses: "Excesos",
  stress_symptoms: "Síntomas de estrés",
}

const OP_LABELS: Record<string, string> = {
  INSERT: "Creado",
  UPDATE: "Actualizado",
  DELETE: "Eliminado",
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return "hace un momento"
  if (mins < 60) return `hace ${mins} min`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `hace ${hrs} h`
  const days = Math.floor(hrs / 24)
  return `hace ${days} día${days !== 1 ? "s" : ""}`
}

type JsonObj = Record<string, unknown>

function getDiff(
  oldData: unknown,
  newData: unknown,
): Array<{ field: string; label: string; from: string; to: string }> {
  if (typeof oldData !== "object" || typeof newData !== "object") return []
  if (!oldData || !newData || Array.isArray(oldData) || Array.isArray(newData)) return []
  const old = oldData as JsonObj
  const next = newData as JsonObj
  return Object.keys(FIELD_LABELS)
    .filter((key) => JSON.stringify(old[key] ?? null) !== JSON.stringify(next[key] ?? null))
    .map((key) => ({
      field: key,
      label: FIELD_LABELS[key],
      from: JSON.stringify(old[key] ?? null),
      to: JSON.stringify(next[key] ?? null),
    }))
}

function summarise(data: unknown): string {
  if (typeof data !== "object" || !data || Array.isArray(data)) return "—"
  const obj = data as JsonObj
  const parts: string[] = []
  if (obj.log_date) parts.push(String(obj.log_date))
  if (obj.watered) parts.push("regada")
  if (obj.water_ml) parts.push(`${obj.water_ml} ml`)
  return parts.join(" · ") || "registro"
}

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: { plant?: string }
}) {
  const supabase = createClient()

  const { data: plants } = await supabase
    .from("plants")
    .select("id, name")
    .eq("is_active", true)
    .order("created_at", { ascending: false })

  const selectedPlantId = searchParams.plant ?? null
  const selectedPlant = plants?.find((p) => p.id === selectedPlantId) ?? null

  type HistoryRow = {
    id: string
    op: string
    changed_at: string
    old_data: unknown
    new_data: unknown
  }

  let rows: HistoryRow[] = []
  if (selectedPlantId) {
    const { data } = await supabase
      .from("log_history")
      .select("id, op, changed_at, old_data, new_data")
      .eq("plant_id", selectedPlantId)
      .order("changed_at", { ascending: false })
      .limit(100)
    rows = (data ?? []) as HistoryRow[]
  }

  return (
    <div className="space-y-6 animate-drift-in">
      <header>
        <p className="label-cap text-accent">— Historial</p>
        <h1 className="font-display text-3xl italic">Auditoría</h1>
      </header>

      {/* Plant filter */}
      <div className="space-y-2">
        <p className="label-cap-sm text-muted-foreground">Filtrar por planta</p>
        <div className="flex flex-wrap gap-2">
          {(plants ?? []).map((plant) => (
            <Link
              key={plant.id}
              href={`/history?plant=${plant.id}`}
              className={[
                "px-3 py-1.5 rounded-full text-sm border transition-colors",
                plant.id === selectedPlantId
                  ? "bg-accent text-accent-foreground border-accent"
                  : "border-border/60 text-muted-foreground hover:border-accent/50 hover:text-foreground",
              ].join(" ")}
            >
              {plant.name}
            </Link>
          ))}
        </div>
      </div>

      {!selectedPlantId && (
        <p className="text-sm text-muted-foreground py-8 text-center">
          Seleccioná una planta para ver su historial.
        </p>
      )}

      {selectedPlantId && rows.length === 0 && (
        <p className="text-sm text-muted-foreground py-8 text-center">
          Sin registros de auditoría para {selectedPlant?.name ?? "esta planta"}.
        </p>
      )}

      {rows.length > 0 && (
        <ol className="relative space-y-4 border-l border-border/60 pl-5">
          {rows.map((row) => {
            const diff = row.op === "UPDATE" ? getDiff(row.old_data, row.new_data) : []
            return (
              <li key={row.id} className="relative">
                <span className="absolute -left-[1.35rem] top-2 size-2.5 rounded-full bg-accent/60 border border-accent" />

                <div className="rounded-xl border border-border/60 bg-card/60 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={[
                        "label-cap-sm px-2 py-0.5 rounded-full",
                        row.op === "INSERT"
                          ? "bg-green-500/15 text-green-500"
                          : row.op === "DELETE"
                            ? "bg-destructive/15 text-destructive"
                            : "bg-accent/15 text-accent",
                      ].join(" ")}
                    >
                      {OP_LABELS[row.op] ?? row.op}
                    </span>
                    <time
                      dateTime={row.changed_at}
                      title={new Date(row.changed_at).toLocaleString("es-AR")}
                      className="text-xs text-muted-foreground"
                    >
                      {formatRelative(row.changed_at)}
                    </time>
                  </div>

                  {row.op === "INSERT" && (
                    <p className="text-sm text-muted-foreground">{summarise(row.new_data)}</p>
                  )}

                  {row.op === "DELETE" && (
                    <p className="text-sm text-muted-foreground">{summarise(row.old_data)}</p>
                  )}

                  {row.op === "UPDATE" && diff.length > 0 && (
                    <ul className="space-y-1">
                      {diff.map((d) => (
                        <li key={d.field} className="text-sm grid grid-cols-[auto_1fr] gap-x-2">
                          <span className="text-muted-foreground">{d.label}:</span>
                          <span>
                            <span className="text-muted-foreground/60 line-through mr-1">{d.from}</span>
                            <span>{d.to}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {row.op === "UPDATE" && diff.length === 0 && (
                    <p className="text-sm text-muted-foreground">Sin cambios en campos rastreados.</p>
                  )}
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}
