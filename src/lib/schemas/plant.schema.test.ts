import { describe, it, expect } from "vitest"
import { plantCreateSchema } from "./plant.schema"

describe("plantCreateSchema", () => {
  const valid = {
    name: "Planta 1",
    genetic: "OG Kush",
    pot_size: "7L",
    origin: "seed" as const,
    description: "",
    supplier: "",
  }

  it("accepts a valid input", () => {
    const result = plantCreateSchema.safeParse(valid)
    expect(result.success).toBe(true)
  })

  it("rejects an empty name", () => {
    const result = plantCreateSchema.safeParse({ ...valid, name: "" })
    expect(result.success).toBe(false)
  })

  it("rejects an empty genetic", () => {
    const result = plantCreateSchema.safeParse({ ...valid, genetic: "" })
    expect(result.success).toBe(false)
  })

  it("accepts pot_size '20L'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "20L" })
    expect(result.success).toBe(true)
  })

  it("accepts pot_size '1.5L'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "1.5L" })
    expect(result.success).toBe(true)
  })

  it("accepts pot_size '500ml'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "500ml" })
    expect(result.success).toBe(true)
  })

  it("rejects pot_size 'big'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, pot_size: "big" })
    expect(result.success).toBe(false)
  })

  it("rejects origin 'other'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, origin: "other" })
    expect(result.success).toBe(false)
  })

  it("accepts origin 'clone'", () => {
    const result = plantCreateSchema.safeParse({ ...valid, origin: "clone" })
    expect(result.success).toBe(true)
  })

  it("treats empty optional fields as valid", () => {
    const result = plantCreateSchema.safeParse({
      ...valid,
      description: "",
      supplier: "",
    })
    expect(result.success).toBe(true)
  })

  it("trims whitespace from name", () => {
    const result = plantCreateSchema.safeParse({ ...valid, name: "  Planta 1  " })
    if (!result.success) throw new Error("expected success")
    expect(result.data.name).toBe("Planta 1")
  })
})
