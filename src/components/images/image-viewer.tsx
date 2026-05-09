"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { X, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { deleteImage } from "@/app/(app)/plants/_actions"
import type { DayImage } from "./day-strip"

type Props = {
  image: DayImage | null
  onClose: () => void
}

export function ImageViewer({ image, onClose }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!image) return null

  async function handleDelete() {
    if (!image) return
    if (!window.confirm("¿Eliminar esta foto?")) return
    setBusy(true)
    setError(null)
    const result = await deleteImage({ imageId: image.id })
    setBusy(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    router.refresh()
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/90 flex flex-col"
    >
      <header className="flex items-center justify-between p-3">
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar">
          <X className="size-5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleDelete}
          disabled={busy}
          className="text-destructive"
        >
          <Trash2 className="size-4 mr-1" />
          Eliminar
        </Button>
      </header>

      <div className="flex-1 flex items-center justify-center px-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.signedUrl}
          alt={image.caption ?? ""}
          className="max-w-full max-h-full object-contain"
        />
      </div>

      {(image.caption || error) && (
        <footer className="p-3 text-center space-y-1">
          {image.caption && <p className="text-sm text-foreground/90">{image.caption}</p>}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
        </footer>
      )}
    </div>
  )
}
