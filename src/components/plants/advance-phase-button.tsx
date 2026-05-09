"use client"

import { useTransition } from "react"
import { Button } from "@/components/ui/button"
import { GROWTH_PHASES, type GrowthPhase } from "@/lib/constants/phases"
import { nextPhase } from "@/lib/plants/phases"
import { advancePlantPhase } from "@/app/(app)/plants/_actions"

const LABELS = Object.fromEntries(GROWTH_PHASES.map((p) => [p.value, p.label])) as Record<
  GrowthPhase,
  string
>

type Props = {
  plantId: string
  currentPhase: GrowthPhase
}

export function AdvancePhaseButton({ plantId, currentPhase }: Props) {
  const next = nextPhase(currentPhase)
  const [pending, startTransition] = useTransition()

  if (!next) return null

  const handleClick = () => {
    if (!window.confirm(`¿Pasar la planta a fase ${LABELS[next]}?`)) return
    startTransition(async () => {
      await advancePlantPhase(plantId)
    })
  }

  return (
    <Button type="button" variant="secondary" onClick={handleClick} disabled={pending}>
      {pending ? "Avanzando..." : `Pasar a ${LABELS[next]}`}
    </Button>
  )
}
