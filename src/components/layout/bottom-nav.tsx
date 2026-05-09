import Link from "next/link"
import { Home, ClipboardList } from "lucide-react"

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur">
      <ul className="grid grid-cols-2 h-16 max-w-md mx-auto">
        <li>
          <Link
            href="/dashboard"
            className="flex flex-col items-center justify-center gap-1 h-full text-xs text-muted-foreground hover:text-foreground"
          >
            <Home className="h-5 w-5" aria-hidden />
            Inicio
          </Link>
        </li>
        <li>
          <Link
            href="/history"
            className="flex flex-col items-center justify-center gap-1 h-full text-xs text-muted-foreground hover:text-foreground"
          >
            <ClipboardList className="h-5 w-5" aria-hidden />
            Historial
          </Link>
        </li>
      </ul>
    </nav>
  )
}
