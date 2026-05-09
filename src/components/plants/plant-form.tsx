"use client"

import { useFormState, useFormStatus } from "react-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type { FormState } from "@/app/(app)/plants/_actions"

export type PlantFormDefaults = {
  name: string
  genetic: string
  pot_size: string
  origin: "seed" | "clone"
  description: string
  supplier: string
}

type Props = {
  mode: "create" | "edit"
  action: (prev: FormState, formData: FormData) => Promise<FormState>
  defaultValues?: PlantFormDefaults
  initialState?: FormState
}

function SubmitButton({ mode }: { mode: "create" | "edit" }) {
  const { pending } = useFormStatus()
  const label =
    mode === "create"
      ? pending ? "Creando..." : "Crear planta"
      : pending ? "Guardando..." : "Guardar cambios"
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {label}
    </Button>
  )
}

export function PlantForm({ mode, action, defaultValues, initialState = null }: Props) {
  const [state, formAction] = useFormState<FormState, FormData>(action, initialState)

  const fieldError = (key: keyof PlantFormDefaults): string | undefined =>
    state?.fieldErrors?.[key]?.[0]

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="name">Nombre</Label>
        <Input id="name" name="name" defaultValue={defaultValues?.name ?? ""} autoComplete="off" />
        {fieldError("name") && <p className="text-sm text-destructive" role="alert">{fieldError("name")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="genetic">Genética</Label>
        <Input id="genetic" name="genetic" defaultValue={defaultValues?.genetic ?? ""} autoComplete="off" />
        {fieldError("genetic") && <p className="text-sm text-destructive" role="alert">{fieldError("genetic")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="pot_size">Tamaño de maceta</Label>
        <Input id="pot_size" name="pot_size" defaultValue={defaultValues?.pot_size ?? ""} placeholder='"7L", "20L", "500ml"' autoComplete="off" />
        {fieldError("pot_size") && <p className="text-sm text-destructive" role="alert">{fieldError("pot_size")}</p>}
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Origen</legend>
        <div className="flex gap-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="origin"
              value="seed"
              defaultChecked={defaultValues?.origin === "seed"}
              aria-label="Semilla"
            />
            Semilla
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="radio"
              name="origin"
              value="clone"
              defaultChecked={defaultValues?.origin === "clone"}
              aria-label="Clon"
            />
            Clon
          </label>
        </div>
        {fieldError("origin") && <p className="text-sm text-destructive" role="alert">{fieldError("origin")}</p>}
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="description">Descripción</Label>
        <textarea
          id="description"
          name="description"
          defaultValue={defaultValues?.description ?? ""}
          rows={3}
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
        {fieldError("description") && <p className="text-sm text-destructive" role="alert">{fieldError("description")}</p>}
      </div>

      <div className="space-y-2">
        <Label htmlFor="supplier">Proveedor</Label>
        <Input id="supplier" name="supplier" defaultValue={defaultValues?.supplier ?? ""} autoComplete="off" />
        {fieldError("supplier") && <p className="text-sm text-destructive" role="alert">{fieldError("supplier")}</p>}
      </div>

      {state?.formError && (
        <p className="text-sm text-destructive" role="alert">{state.formError}</p>
      )}

      <SubmitButton mode={mode} />
    </form>
  )
}
