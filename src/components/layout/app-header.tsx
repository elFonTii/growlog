import Link from "next/link"
import { Plus } from "lucide-react"

export function AppHeader() {
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur">
      <div className="max-w-md mx-auto h-14 flex items-center justify-between px-4">
        <Link href="/dashboard" className="font-bold text-lg">
          🌿 GrowLog
        </Link>
        <Link
          href="/plants/new"
          aria-label="Nueva planta"
          className="inline-flex items-center justify-center h-9 w-9 rounded-full bg-primary text-primary-foreground"
        >
          <Plus className="h-5 w-5" aria-hidden />
        </Link>
      </div>
    </header>
  )
}
