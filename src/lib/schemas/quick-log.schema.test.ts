import { describe, it, expect } from "vitest"
import { quickLogSchema } from "./quick-log.schema"

const PLANT_ID = "550e8400-e29b-41d4-a716-446655440000"

describe("quickLogSchema", () => {
  it("accepts a valid watered entry", () => {
    const result = quickLogSchema.safeParse({
      plantId: PLANT_ID,
      watered: true,
      waterMl: 500,
      waterType: "sweet",
    })
    expect(result.success).toBe(true)
  })

  it("accepts a photo-only entry", () => {
    const result = quickLogSchema.safeParse({
      plantId: PLANT_ID,
      imagePath: "user/plant/2026-05-10/123.webp",
    })
    expect(result.success).toBe(true)
  })

  it("defaults watered to false when omitted", () => {
    const result = quickLogSchema.safeParse({ plantId: PLANT_ID })
    expect(result.success).toBe(true)
    if (result.success) expect(result.data.watered).toBe(false)
  })

  it("rejects invalid uuid for plantId", () => {
    const result = quickLogSchema.safeParse({ plantId: "not-a-uuid", watered: true })
    expect(result.success).toBe(false)
  })

  it("rejects waterMl of zero", () => {
    const result = quickLogSchema.safeParse({ plantId: PLANT_ID, watered: true, waterMl: 0 })
    expect(result.success).toBe(false)
  })

  it("rejects unknown waterType", () => {
    const result = quickLogSchema.safeParse({ plantId: PLANT_ID, watered: true, waterType: "sparkling" })
    expect(result.success).toBe(false)
  })

  it("rejects caption longer than 280 chars", () => {
    const result = quickLogSchema.safeParse({
      plantId: PLANT_ID,
      imagePath: "some/path.webp",
      caption: "x".repeat(281),
    })
    expect(result.success).toBe(false)
  })

  it("rejects empty string imagePath", () => {
    const result = quickLogSchema.safeParse({
      plantId: PLANT_ID,
      imagePath: "",
    })
    expect(result.success).toBe(false)
  })
})
