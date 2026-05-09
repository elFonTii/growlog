"use client"

import { useState } from "react"
import { ImageViewer } from "./image-viewer"
import type { DayImage } from "./day-strip"

type Props = {
  images: DayImage[]
  children: React.ReactNode
}

export function GalleryClient({ images, children }: Props) {
  const [openId, setOpenId] = useState<string | null>(null)
  const open = images.find((i) => i.id === openId) ?? null

  function onClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement
    const a = target.closest("a[data-image-id]") as HTMLAnchorElement | null
    if (!a) return
    e.preventDefault()
    const id = a.getAttribute("data-image-id")
    if (id) setOpenId(id)
  }

  return (
    <div onClick={onClick}>
      {children}
      <ImageViewer image={open} onClose={() => setOpenId(null)} />
    </div>
  )
}
