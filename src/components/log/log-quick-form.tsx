"use client"

import { useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { compressToWebP } from "@/lib/images/compress"
import { WATER_TYPES } from "@/lib/constants/water-types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { saveQuickLog } from "@/app/(app)/log/new/_actions"

type Props = {
  plantId: string
  userId: string
}

export function LogQuickForm({ plantId, userId }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [caption, setCaption] = useState("")
  const [watered, setWatered] = useState(false)
  const [waterMl, setWaterMl] = useState("")
  const [waterType, setWaterType] = useState("")
  const [status, setStatus] = useState<"idle" | "working">("idle")
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (!file && !watered) {
      setError("Agregá al menos una foto o registrá el riego.")
      return
    }

    setStatus("working")

    try {
      let imagePath: string | undefined

      if (file) {
        const compressed = await compressToWebP(file)
        const today = new Date().toISOString().slice(0, 10)
        const path = `${userId}/${plantId}/${today}/${Date.now()}.webp`
        const supabase = createClient()
        const { error: upErr } = await supabase.storage
          .from("grow-images")
          .upload(path, compressed, { contentType: "image/webp" })
        if (upErr) {
          setError(`No se pudo subir la foto: ${upErr.message}`)
          setStatus("idle")
          return
        }
        imagePath = path
      }

      const result = await saveQuickLog({
        plantId,
        watered,
        waterMl: waterMl ? Number(waterMl) : undefined,
        waterType: waterType || undefined,
        imagePath,
        caption: caption || undefined,
      })

      // saveQuickLog calls redirect() on success so we only reach here on error
      if (result && !result.ok) {
        setError(result.error)
        setStatus("idle")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado")
      setStatus("idle")
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {/* Photo */}
      <section className="space-y-3">
        <p className="label-cap text-muted-foreground">— Foto</p>
        <div className="space-y-1.5">
          <Label htmlFor="photo">Imagen (opcional)</Label>
          <Input
            id="photo"
            type="file"
            accept="image/*"
            // eslint-disable-next-line @typescript-eslint/ban-ts-comment
            // @ts-ignore — non-standard but supported on mobile
            capture="environment"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            disabled={status === "working"}
          />
        </div>
        {file && (
          <div className="space-y-1.5">
            <Label htmlFor="caption">Comentario (opcional)</Label>
            <Input
              id="caption"
              type="text"
              value={caption}
              maxLength={280}
              placeholder="Anotá algo sobre esta foto…"
              onChange={(e) => setCaption(e.target.value)}
              disabled={status === "working"}
            />
          </div>
        )}
      </section>

      {/* Irrigation */}
      <section className="space-y-3">
        <p className="label-cap text-muted-foreground">— Riego</p>
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={watered}
            onChange={(e) => setWatered(e.target.checked)}
            disabled={status === "working"}
            className="size-4 rounded border-border accent-[hsl(var(--accent))]"
          />
          <span className="text-sm">¿Regaste hoy?</span>
        </label>

        {watered && (
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="waterMl">ml de agua</Label>
              <Input
                id="waterMl"
                type="number"
                min={1}
                value={waterMl}
                placeholder="500"
                onChange={(e) => setWaterMl(e.target.value)}
                disabled={status === "working"}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="waterType">Tipo</Label>
              <select
                id="waterType"
                value={waterType}
                onChange={(e) => setWaterType(e.target.value)}
                disabled={status === "working"}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">— Tipo</option>
                {WATER_TYPES.map((wt) => (
                  <option key={wt.value} value={wt.value}>
                    {wt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={status === "working"} className="w-full">
        {status === "working" ? "Guardando…" : "Guardar registro"}
      </Button>
    </form>
  )
}
