import Link from "next/link"
import { Plus } from "lucide-react"

function todayLabel() {
  const d = new Date()
  const month = d.toLocaleString("es-AR", { month: "short" }).replace(".", "").toUpperCase()
  return { day: String(d.getDate()).padStart(2, "0"), month, year: d.getFullYear() }
}

export function AppHeader() {
  const { day, month, year } = todayLabel()
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/80 backdrop-blur-md">
      <div className="max-w-md mx-auto h-16 flex items-center justify-between px-4">
        <Link href="/dashboard" className="flex items-baseline gap-2 group">
          <span className="font-display italic text-2xl tracking-tight group-hover:text-accent transition-colors">
            GrowLog
          </span>
          <span className="size-1.5 rounded-full bg-accent animate-pulse-dot" aria-hidden />
        </Link>

        <div className="flex items-center gap-3">
          <div className="text-right leading-none hidden xs:block">
            <div className="label-cap-sm text-muted-foreground">{month} · {year}</div>
            <div className="font-mono text-xs text-foreground/80">día {day}</div>
          </div>
          <Link
            href="/plants/new"
            aria-label="Nueva planta"
            className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-accent text-accent-foreground glow-primary hover:scale-105 active:scale-95 transition-transform"
          >
            <Plus className="h-5 w-5" aria-hidden strokeWidth={2.5} />
          </Link>
        </div>
      </div>
      <div className="rule-dotted h-px" aria-hidden />
    </header>
  )
}
