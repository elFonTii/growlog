"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Images, Plus, ClipboardList } from "lucide-react"

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 pb-[env(safe-area-inset-bottom)]">
      <div className="rule-dotted h-px max-w-md mx-auto" aria-hidden />
      <div className="bg-background/85 backdrop-blur-md border-t border-border/60">
        <ul className="grid grid-cols-4 h-16 max-w-md mx-auto items-center">
          <NavItem href="/dashboard" label="Inicio" icon={Home} active={pathname === "/dashboard"} />
          <NavItem href="/gallery" label="Galería" icon={Images} active={pathname === "/gallery"} />

          {/* Registrar — elevated FAB in slot 3 */}
          <li className="flex items-center justify-center">
            <Link
              href="/log/new"
              aria-label="Registrar"
              className="relative -mt-5 flex items-center justify-center size-14 rounded-full bg-accent text-accent-foreground shadow-lg ring-4 ring-background hover:brightness-110 transition-all"
            >
              <Plus className="size-6" strokeWidth={2} />
              <span className="sr-only">Registrar</span>
            </Link>
          </li>

          <NavItem href="/history" label="Historial" icon={ClipboardList} active={pathname === "/history"} />
        </ul>
      </div>
    </nav>
  )
}

function NavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string
  label: string
  icon: React.ElementType
  active: boolean
}) {
  return (
    <li>
      <Link
        href={href}
        aria-current={active ? "page" : undefined}
        className={[
          "relative flex flex-col items-center justify-center gap-1 h-16 w-full",
          active ? "text-accent" : "text-muted-foreground hover:text-accent",
          "transition-colors",
        ].join(" ")}
      >
        {active && (
          <span
            data-testid="active-indicator"
            className="absolute top-0 left-1/2 -translate-x-1/2 h-0.5 w-8 bg-accent rounded-b-full"
          />
        )}
        <Icon className="h-5 w-5" aria-hidden strokeWidth={1.75} />
        <span className="label-cap-sm">{label}</span>
      </Link>
    </li>
  )
}
