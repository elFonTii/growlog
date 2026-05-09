import type { GrowthPhase } from "@/lib/constants/phases"

export const PHASE_ORDER: GrowthPhase[] = [
  "seedling",
  "vegetative",
  "flowering",
  "curing",
  "harvested",
]

export function nextPhase(current: GrowthPhase): GrowthPhase | null {
  const idx = PHASE_ORDER.indexOf(current)
  if (idx < 0 || idx === PHASE_ORDER.length - 1) return null
  return PHASE_ORDER[idx + 1]
}
