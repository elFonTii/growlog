"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { ChevronLeft, ChevronRight } from "lucide-react"

type Props = {
  plantId?: string
  selectedDate: string // YYYY-MM-DD
  datesWithImages: Set<string>
}

const MONTHS_ES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
]

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

function iso(year: number, month0: number, day: number): string {
  return `${year}-${pad(month0 + 1)}-${pad(day)}`
}

function daysInMonth(year: number, month0: number): number {
  return new Date(year, month0 + 1, 0).getDate()
}

export function GalleryCalendar({ plantId, selectedDate, datesWithImages }: Props) {
  const router = useRouter()
  const [year, month0] = (() => {
    const [y, m] = selectedDate.split("-").map(Number)
    return [y, m - 1]
  })()
  const [viewYear, setViewYear] = useState(year)
  const [viewMonth, setViewMonth] = useState(month0)

  const today = new Date()
  const todayIso = iso(today.getFullYear(), today.getMonth(), today.getDate())

  const total = daysInMonth(viewYear, viewMonth)
  const days = Array.from({ length: total }, (_, i) => i + 1)

  function goPrev() {
    if (viewMonth === 0) {
      setViewYear(viewYear - 1)
      setViewMonth(11)
    } else setViewMonth(viewMonth - 1)
  }
  function goNext() {
    if (viewMonth === 11) {
      setViewYear(viewYear + 1)
      setViewMonth(0)
    } else setViewMonth(viewMonth + 1)
  }

  function pick(day: number) {
    const d = iso(viewYear, viewMonth, day)
    if (d > todayIso) return
    // undefined = global gallery (/gallery), string = per-plant gallery
    const href = plantId != null
      ? `/plants/${plantId}/gallery?date=${d}`
      : `/gallery?date=${d}`
    router.push(href, { scroll: false })
  }

  return (
    <div className="rounded-2xl border border-border/70 bg-card p-4">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={goPrev}
          className="size-8 rounded-full hover:bg-muted/40 flex items-center justify-center"
          aria-label="Mes anterior"
        >
          <ChevronLeft className="size-4" />
        </button>
        <p className="font-display text-lg italic">
          {MONTHS_ES[viewMonth]} {viewYear}
        </p>
        <button
          type="button"
          onClick={goNext}
          className="size-8 rounded-full hover:bg-muted/40 flex items-center justify-center"
          aria-label="Mes siguiente"
        >
          <ChevronRight className="size-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const dIso = iso(viewYear, viewMonth, d)
          const has = datesWithImages.has(dIso)
          const selected = dIso === selectedDate
          const future = dIso > todayIso
          return future ? (
            <span
              key={d}
              aria-label={`${d} de ${MONTHS_ES[viewMonth]}`}
              className="relative aspect-square text-sm rounded-md flex items-center justify-center opacity-30"
            >
              <span>{d}</span>
            </span>
          ) : (
            <button
              key={d}
              type="button"
              onClick={() => pick(d)}
              data-has-images={has ? "true" : "false"}
              data-selected={selected ? "true" : "false"}
              aria-label={`${d} de ${MONTHS_ES[viewMonth]}`}
              className={[
                "relative aspect-square text-sm rounded-md flex items-center justify-center",
                selected ? "bg-accent text-accent-foreground" : "hover:bg-muted/40",
              ].join(" ")}
            >
              <span>{d}</span>
              {has && !selected && (
                <span
                  className="absolute bottom-1 size-1 rounded-full bg-accent"
                  aria-hidden
                />
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
