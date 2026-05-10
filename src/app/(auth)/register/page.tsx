"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { ArrowRight, Loader2 } from "lucide-react"
import { registerSchema, type RegisterInput } from "@/lib/schemas/auth.schema"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

export default function RegisterPage() {
  const router = useRouter()
  const [serverError, setServerError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) })

  async function onSubmit(values: RegisterInput) {
    setServerError(null)
    const supabase = createClient()
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
    })
    if (error) {
      setServerError(error.message)
      return
    }
    if (!data.session) {
      setServerError("No se pudo iniciar sesión automáticamente. Probá entrar manualmente.")
      return
    }
    router.push("/dashboard")
    router.refresh()
  }

  return (
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="label-cap text-accent">— Nueva bitácora</p>
        <h2 className="font-display text-5xl tracking-tight">
          <span className="italic font-light">Plantá</span>{" "}
          <span className="font-medium">la primera hoja.</span>
        </h2>
        <p className="text-sm text-muted-foreground max-w-xs">
          Todo cultivo arranca con una semilla y una página en blanco. Esta es la página.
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
            autoComplete="new-password"
            placeholder="mínimo 8 caracteres"
            className="font-mono text-sm tracking-widest"
            {...register("password")}
          />
          {errors.password && (
            <p className="label-cap-sm text-destructive">↳ {errors.password.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <label htmlFor="confirmPassword" className="label-cap text-foreground/70 flex items-center gap-2">
            <span>03</span>
            <span className="text-muted-foreground/40">·</span>
            <span>Confirmar contraseña</span>
          </label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="otra vez"
            className="font-mono text-sm tracking-widest"
            {...register("confirmPassword")}
          />
          {errors.confirmPassword && (
            <p className="label-cap-sm text-destructive">↳ {errors.confirmPassword.message}</p>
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
              <span>Sembrando…</span>
            </>
          ) : (
            <>
              <span>Abrir bitácora</span>
              <ArrowRight className="size-4 transition-transform group-hover/btn:translate-x-0.5" />
            </>
          )}
        </Button>
      </form>

      <div className="rule-dotted h-px" aria-hidden />

      <p className="text-sm text-center text-muted-foreground">
        ¿Ya tenés cuenta?{" "}
        <Link href="/login" className="text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid">
          Volvé al diario
        </Link>
      </p>
    </div>
  )
}
