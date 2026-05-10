import Link from "next/link"
import { Home, ClipboardList } from "lucide-react"

export function BottomNav() {
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)]">
      <div className="rule-dotted h-px max-w-md mx-auto" aria-hidden />
      <div className="bg-background/85 backdrop-blur-md border-t border-border/60">
        <ul className="grid grid-cols-2 h-16 max-w-md mx-auto">
          <li>
            <Link
              href="/dashboard"
              className="group/nav relative flex flex-col items-center justify-center gap-1 h-full text-muted-foreground hover:text-accent transition-colors"
            >
              <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 bg-accent rounded-b-full opacity-0 group-hover/nav:opacity-100 transition-opacity" />
              <Home className="h-5 w-5" aria-hidden strokeWidth={1.75} />
              <span className="label-cap-sm">Inicio</span>
            </Link>
          </li>
          <li>
            <Link
              href="/history"
              className="group/nav relative flex flex-col items-center justify-center gap-1 h-full text-muted-foreground hover:text-accent transition-colors"
            >
              <span className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 bg-accent rounded-b-full opacity-0 group-hover/nav:opacity-100 transition-opacity" />
              <ClipboardList className="h-5 w-5" aria-hidden strokeWidth={1.75} />
              <span className="label-cap-sm">Historial</span>
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  )
}
