export const GROWTH_PHASES = [
  { value: "seedling", label: "Plántula" },
  { value: "vegetative", label: "Vegetativa" },
  { value: "flowering", label: "Floración" },
  { value: "curing", label: "Curado" },
  { value: "harvested", label: "Cosechada" },
] as const

export type GrowthPhase = (typeof GROWTH_PHASES)[number]["value"]
