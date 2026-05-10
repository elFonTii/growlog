import { HerbariumMark } from "@/components/decor/herbarium-mark"

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh grid lg:grid-cols-[1.05fr_1fr]">
      {/* — Specimen panel — */}
      <aside className="relative hidden lg:flex items-stretch overflow-hidden border-r border-border/60 bg-[hsl(var(--moss-deep)/0.35)]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,hsl(var(--accent)/0.18),transparent_60%)]" />
        <div className="absolute inset-y-12 right-10 w-px rule-perf rotate-90 origin-top opacity-50" aria-hidden />

        <div className="relative z-10 flex flex-col w-full p-12 xl:p-16">
          {/* taxonomic header */}
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <span className="inline-block size-2 rounded-full bg-accent animate-pulse-dot" aria-hidden />
              <span className="label-cap text-foreground/75">Folium · No. 001</span>
            </div>
            <span className="label-cap-sm text-foreground/60">Bitácora · Indoor</span>
          </div>

          {/* hero typography */}
          <div className="flex-1 flex flex-col justify-center -mt-6">
            <p className="label-cap text-accent/90 mb-6">Cannabis sativa L. — Specimen Diary</p>
            <h1 className="font-display text-[clamp(3.5rem,8vw,6.5rem)] leading-[0.9] tracking-tight">
              <span className="block italic font-light">Grow</span>
              <span className="block font-medium -mt-2">Log<span className="text-accent">.</span></span>
            </h1>
            <p className="mt-8 max-w-md text-base text-foreground/80 leading-relaxed">
              Un cuaderno para tu cuarto de cultivo. Riegos, fenotipos, fases y fotos —
              prensados como un herbario digital, día por día.
            </p>

            <div className="mt-10 flex items-center gap-6">
              <div>
                <div className="font-display italic text-3xl text-accent">365</div>
                <div className="label-cap-sm text-foreground/60">días/ciclo</div>
              </div>
              <div className="h-10 w-px bg-border/60" />
              <div>
                <div className="font-display italic text-3xl">5</div>
                <div className="label-cap-sm text-foreground/60">fases</div>
              </div>
              <div className="h-10 w-px bg-border/60" />
              <div>
                <div className="font-display italic text-3xl">∞</div>
                <div className="label-cap-sm text-foreground/60">memoria</div>
              </div>
            </div>
          </div>

          {/* specimen footer */}
          <footer className="flex items-end justify-between text-foreground/60 mt-auto pt-12">
            <div className="space-y-1">
              <div className="label-cap-sm">collected by</div>
              <div className="font-display italic text-lg">— el cultivador</div>
            </div>
            <div className="text-right space-y-1">
              <div className="label-cap-sm">edition</div>
              <div className="font-mono text-xs">v.1.0 · MMXXVI</div>
            </div>
          </footer>
        </div>

        {/* botanical illustration */}
        <div className="absolute right-[-2rem] top-1/2 -translate-y-1/2 text-accent/25 animate-leaf-sway pointer-events-none">
          <HerbariumMark size={360} />
        </div>
      </aside>

      {/* — Form panel — */}
      <main className="relative flex items-center justify-center p-6 sm:p-12">
        {/* mobile-only wordmark */}
        <div className="lg:hidden absolute top-6 left-6 right-6 flex items-center justify-between">
          <div className="font-display italic text-2xl">GrowLog<span className="text-accent">.</span></div>
          <span className="label-cap-sm text-muted-foreground">Specimen No. 001</span>
        </div>

        <div className="w-full max-w-sm animate-drift-in">{children}</div>

        <div aria-hidden className="hidden lg:block absolute bottom-8 left-1/2 -translate-x-1/2 label-cap-sm text-muted-foreground/60">
          ⌘ · GrowLog · {new Date().getFullYear()}
        </div>
      </main>
    </div>
  )
}
