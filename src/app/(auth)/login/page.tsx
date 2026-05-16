"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, Loader2 } from "lucide-react"
import { loginSchema, type LoginInput } from "@/lib/schemas/auth.schema"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function LoginPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema) })

  async function onSubmit(values: LoginInput) {
    setServerError(null)
    const supabase = createClient()
    const { error } = await supabase.auth.signInWithPassword(values)
    if (error) {
      setServerError(error.message)
      return
    }
    router.push("/dashboard")
    router.refresh()
  }

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="label-cap text-accent">— Acceso · Specimen Diary</p>
        <h2 className="font-display text-5xl tracking-tight">
          <span className="italic font-light">Volvé</span>{" "}
          <span className="font-medium">a ingresar.</span>
        </h2>
        <p className="text-sm text-muted-foreground max-w-xs">
          Las plantas no esperan. Dejaste un registro a la mitad —
          retomá donde lo dejaste.
        </p>
      </header>

      <div className="rule-perf h-px" aria-hidden />

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="space-y-2">
          <label htmlFor="email" className="label-cap text-foreground/70 flex items-center gap-2">
            <span>01</span>
            <span className="text-muted-foreground/40">·</span>
            <span>Email</span>
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="cultivador@ejemplo.com"
            className="font-mono text-sm"
            {...register("email")}
          />
          {errors.email && (
            <p className="label-cap-sm text-destructive">↳ {errors.email.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="password" className="label-cap text-foreground/70 flex items-center gap-2">
            <span>02</span>
            <span className="text-muted-foreground/40">·</span>
            <span>Contraseña</span>
          </label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            className="font-mono text-sm tracking-widest"
            {...register("password")}
          />
          {errors.password && (
            <p className="label-cap-sm text-destructive">↳ {errors.password.message}</p>
          )}
        </div>

        {serverError && (
          <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            <span className="label-cap-sm block opacity-70 mb-0.5">Error</span>
            {serverError}
          </div>
        )}

        <Button
          type="submit"
          className="w-full h-11 group/btn glow-primary text-[0.95rem] gap-2"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Cargando…</span>
            </>
          ) : (
            <>
              <span>Entrar al diario</span>
              <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" />
            </>
          )}
        </Button>
      </form>

      <div className="rule-dotted h-px" aria-hidden />

      <p className="text-sm text-center text-muted-foreground">
        ¿Primer cultivo?{" "}
        <Link href="/register" className="text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid">
          Abrí una bitácora
        </Link>
      </p>
    </div>
  )
}
