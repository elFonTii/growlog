"use client"

import { useRef, useEffect } from "react"
import { cn } from "@/lib/utils"

type Props = {
  value: string
  onChange: (v: string) => void
  length?: number
  disabled?: boolean
  autoFocus?: boolean
  id?: string
  ariaLabel?: string
}

export function PinPad({
  value,
  onChange,
  length = 4,
  disabled,
  autoFocus,
  id,
  ariaLabel = "PIN",
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  function focusInput() {
    inputRef.current?.focus()
  }

  return (
    <div className="relative select-none" onClick={focusInput}>
      <input
        ref={inputRef}
        id={id}
        type="tel"
        inputMode="numeric"
        pattern="\d*"
        autoComplete="one-time-code"
        maxLength={length}
        value={value}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, "").slice(0, length)
          onChange(next)
        }}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer focus:outline-none"
      />
      <div className="flex justify-center gap-3 pointer-events-none">
        {Array.from({ length }).map((_, i) => {
          const filled = i < value.length
          const active = i === value.length && !disabled
          return (
            <div
              key={i}
              className={cn(
                "h-14 w-12 rounded-md border bg-card/60 flex items-center justify-center transition-all",
                filled ? "border-accent" : "border-border/70",
                active && "border-accent/70 ring-1 ring-accent/40",
                disabled && "opacity-50",
              )}
            >
              {filled && (
                <span className="block h-3 w-3 rounded-full bg-accent animate-pulse-dot" />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
