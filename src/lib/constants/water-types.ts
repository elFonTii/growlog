export const WATER_TYPES = [
  { value: "sweet", label: "Dulce (corriente)" },
  { value: "distilled", label: "Destilada" },
  { value: "osmosis", label: "Ósmosis inversa" },
  { value: "tap", label: "Sin filtrar" },
] as const

export type WaterType = (typeof WATER_TYPES)[number]["value"]
