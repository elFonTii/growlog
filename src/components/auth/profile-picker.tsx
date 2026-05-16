"use client"

import { useEffect, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ArrowLeft, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { PinPad } from "./pin-pad"
import {
  loginWithPinAction,
  setupPinAction,
} from "@/app/(auth)/login/_actions"

export type Profile = {
  id: string
  displayName: string
  avatarColor: string
  hasPin: boolean
}

// Maps the avatar_color tokens stored in DB to gradient classes.
const COLOR_MAP: Record<string, string> = {
  sage:  "from-[hsl(120,30%,42%)] to-[hsl(140,40%,22%)]",
  amber: "from-[hsl(38,82%,55%)]  to-[hsl(22,72%,32%)]",
  plum:  "from-[hsl(295,42%,48%)] to-[hsl(310,52%,26%)]",
}

function gradientFor(color: string): string {
  return COLOR_MAP[color] ?? "from-[hsl(140,20%,40%)] to-[hsl(160,30%,22%)]"
}

function initialsOf(name: string): string {
  const trimmed = name.trim()
  if (!trimmed) return "?"
  return trimmed.charAt(0).toUpperCase()
}

type Stage =
  | { kind: "select" }
  | { kind: "enter"; profile: Profile }
  | { kind: "setup-enter"; profile: Profile }
  | { kind: "setup-confirm"; profile: Profile; pin: string }

export function ProfilePicker({ profiles }: { profiles: Profile[] }) {
  const router = useRouter()
  const [stage, setStage] = useState<Stage>({ kind: "select" })
  const [value, setValue] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()

  function pick(profile: Profile) {
    setError(null)
    setValue("")
    setStage({ kind: profile.hasPin ? "enter" : "setup-enter", profile })
  }

  function back() {
    setError(null)
    setValue("")
    setStage({ kind: "select" })
  }

  useEffect(() => {
    if (pending || value.length !== 4) return

    if (stage.kind === "enter") {
      const profile = stage.profile
      const pin = value
      startTransition(async () => {
        setError(null)
        const res = await loginWithPinAction(profile.id, pin)
        if (!res.ok) {
          setError(res.error)
          setValue("")
        } else {
          router.replace("/dashboard")
          router.refresh()
        }
      })
    } else if (stage.kind === "setup-enter") {
      const profile = stage.profile
      const pin = value
      setStage({ kind: "setup-confirm", profile, pin })
      setValue("")
    } else if (stage.kind === "setup-confirm") {
      const profile = stage.profile
      const pin = stage.pin
      const confirmPin = value
      startTransition(async () => {
        setError(null)
        const res = await setupPinAction(profile.id, pin, confirmPin)
        if (!res.ok) {
          setError(res.error)
          setStage({ kind: "setup-enter", profile })
          setValue("")
        } else {
          router.replace("/dashboard")
          router.refresh()
        }
      })
    }
  }, [value, stage, pending, router])

  if (stage.kind === "select") {
    return <ProfileGrid profiles={profiles} onPick={pick} />
  }

  return (
    <PinView
      stage={stage}
      value={value}
      onChange={setValue}
      onBack={back}
      pending={pending}
      error={error}
    />
  )
}

function ProfileGrid({
  profiles,
  onPick,
}: {
  profiles: Profile[]
  onPick: (p: Profile) => void
}) {
  return (
    <div className="space-y-10">
      <header className="space-y-3 text-center">
        <p className="label-cap text-accent">— Acceso · Specimen Diary</p>
        <h2 className="font-display text-5xl tracking-tight">
          <span className="italic font-light">¿Quién</span>{" "}
          <span className="font-medium">cultiva?</span>
        </h2>
        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
          Elegí tu bitácora para entrar.
        </p>
      </header>

      <div className="rule-perf h-px" aria-hidden />

      {profiles.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">
          No hay perfiles configurados.
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-4 sm:gap-6">
          {profiles.map((profile) => (
            <li key={profile.id}>
              <button
                type="button"
                onClick={() => onPick(profile)}
                className="group/profile w-full flex flex-col items-center gap-3 focus:outline-none"
              >
                <span
                  className={cn(
                    "block aspect-square w-full rounded-xl border border-border/60",
                    "bg-gradient-to-br shadow-inner",
                    "flex items-center justify-center",
                    "transition-transform duration-200 group-hover/profile:scale-[1.04] group-focus-visible/profile:scale-[1.04]",
                    "group-hover/profile:border-accent group-focus-visible/profile:border-accent",
                    gradientFor(profile.avatarColor),
                  )}
                >
                  <span className="font-display italic text-5xl text-background/90 drop-shadow-sm">
                    {initialsOf(profile.displayName)}
                  </span>
                </span>
                <span className="space-y-0.5 text-center">
                  <span className="block font-display text-base tracking-tight text-foreground/90 group-hover/profile:text-accent transition-colors">
                    {profile.displayName}
                  </span>
                  {!profile.hasPin && (
                    <span className="block label-cap-sm text-muted-foreground/70">
                      sin PIN
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function PinView({
  stage,
  value,
  onChange,
  onBack,
  pending,
  error,
}: {
  stage: Exclude<Stage, { kind: "select" }>
  value: string
  onChange: (v: string) => void
  onBack: () => void
  pending: boolean
  error: string | null
}) {
  const profile = stage.profile
  const settingUp = stage.kind !== "enter"
  const confirming = stage.kind === "setup-confirm"

  const title = settingUp
    ? confirming
      ? "Confirmá tu PIN"
      : "Creá tu PIN"
    : `Hola, ${profile.displayName}`

  const hint = settingUp
    ? confirming
      ? "Ingresá el PIN otra vez para verificar."
      : "Es la primera vez que entrás. Elegí un PIN de 4 dígitos."
    : "Ingresá tu PIN de 4 dígitos."

  return (
    <div className="space-y-10">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          disabled={pending}
          className="inline-flex items-center gap-1 label-cap text-muted-foreground hover:text-foreground transition-colors disabled:opacity-50"
        >
          <ArrowLeft className="size-3.5" />
          <span>Volver</span>
        </button>
      </div>

      <header className="space-y-4 text-center">
        <span
          className={cn(
            "mx-auto block size-20 rounded-xl border border-border/60",
            "bg-gradient-to-br shadow-inner",
            "flex items-center justify-center",
            gradientFor(profile.avatarColor),
          )}
        >
          <span className="font-display italic text-4xl text-background/90">
            {initialsOf(profile.displayName)}
          </span>
        </span>
        <div className="space-y-1.5">
          <p className="label-cap text-accent">
            {settingUp ? (confirming ? "02 · Confirmación" : "01 · Nuevo PIN") : "Acceso"}
          </p>
          <h2 className="font-display text-3xl tracking-tight">{title}</h2>
          <p className="text-sm text-muted-foreground max-w-xs mx-auto">{hint}</p>
        </div>
      </header>

      <div className="rule-perf h-px" aria-hidden />

      <PinPad
        value={value}
        onChange={onChange}
        disabled={pending}
        autoFocus
        ariaLabel="PIN"
      />

      {pending && (
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span>Verificando…</span>
        </div>
      )}

      {error && !pending && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive text-center"
        >
          <span className="label-cap-sm block opacity-70 mb-0.5">Error</span>
          {error}
        </div>
      )}
    </div>
  )
}
