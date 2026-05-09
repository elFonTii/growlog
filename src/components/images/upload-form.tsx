"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"
import { compressToWebP } from "@/lib/images/compress"
import { recordImages } from "@/app/(app)/plants/_actions"

const today = () => new Date().toISOString().slice(0, 10)

type Props = {
  plantId: string
  userId: string
}

export function UploadForm({ plantId, userId }: Props) {
  const router = useRouter()
  const [date, setDate] = useState(today())
  const [caption, setCaption] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [status, setStatus] = useState<"idle" | "working">("idle")
  const [error, setError] = useState<string | null>(null)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setError(null)

    if (files.length === 0) {
      setError("Seleccioná al menos una foto.")
      return
    }
    if (files.length > 20) {
      setError("Máximo 20 fotos por subida.")
      return
    }

    setStatus("working")

    try {
      const supabase = createClient()
      const stamp = Date.now()
      const paths: string[] = []

      for (let i = 0; i < files.length; i++) {
        const compressed = await compressToWebP(files[i])
        const path = `${userId}/${plantId}/${date}/${stamp}-${i}.webp`
        const { error: upErr } = await supabase.storage
          .from("grow-images")
          .upload(path, compressed, { contentType: "image/webp" })
        if (upErr) {
          setError(`No se pudo subir ${files[i].name}: ${upErr.message}`)
          setStatus("idle")
          return
        }
        paths.push(path)
      }

      const result = await recordImages({ plantId, date, paths, caption })
      if (!result.ok) {
        setError(result.error)
        setStatus("idle")
        return
      }

      router.push(`/plants/${plantId}/gallery?date=${date}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado")
      setStatus("idle")
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="date">Fecha</Label>
        <Input
          id="date"
          type="date"
          value={date}
          max={today()}
          onChange={(e) => setDate(e.target.value)}
          disabled={status === "working"}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="files">Fotos</Label>
        <Input
          id="files"
          type="file"
          accept="image/*"
          // eslint-disable-next-line @typescript-eslint/ban-ts-comment
          // @ts-ignore — non-standard but supported on mobile
          capture="environment"
          multiple
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          disabled={status === "working"}
        />
        {files.length > 0 && (
          <p className="text-xs text-muted-foreground">{files.length} archivo(s) seleccionado(s)</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="caption">Comentario (opcional)</Label>
        <Input
          id="caption"
          type="text"
          value={caption}
          maxLength={200}
          onChange={(e) => setCaption(e.target.value)}
          disabled={status === "working"}
        />
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={status === "working"} className="w-full">
        {status === "working" ? "Subiendo..." : "Subir"}
      </Button>
    </form>
  )
}
