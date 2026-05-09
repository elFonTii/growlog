export const STRESS_SYMPTOMS = [
  "Wind burn",
  "Light stress",
  "Heat stress",
  "Overwatering",
  "Underwatering",
  "Root bound",
  "pH fluctuation",
  "Transplant shock",
] as const
export type StressSymptom = (typeof STRESS_SYMPTOMS)[number]

export const EXCESSES = [
  "Nitrogen (N)",
  "Phosphorus (P)",
  "Potassium (K)",
  "Calcium (Ca)",
  "Magnesium (Mg)",
  "Iron (Fe)",
  "Boron (B)",
  "Zinc (Zn)",
] as const
export type Excess = (typeof EXCESSES)[number]

export const DEFICIENCIES = [
  "Nitrogen (N)",
  "Phosphorus (P)",
  "Potassium (K)",
  "Calcium (Ca)",
  "Magnesium (Mg)",
  "Sulfur (S)",
  "Iron (Fe)",
  "Manganese (Mn)",
  "Boron (B)",
  "Zinc (Zn)",
  "Copper (Cu)",
] as const
export type Deficiency = (typeof DEFICIENCIES)[number]
