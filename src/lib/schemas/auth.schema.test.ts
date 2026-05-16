import { describe, it, expect } from "vitest"
import { pinSchema, setupPinSchema } from "./auth.schema"

describe("pinSchema", () => {
  it("accepts a 4-digit numeric PIN", () => {
    expect(pinSchema.safeParse("1234").success).toBe(true)
  })

  it("rejects non-numeric characters", () => {
    expect(pinSchema.safeParse("12a4").success).toBe(false)
  })

  it("rejects wrong length", () => {
    expect(pinSchema.safeParse("123").success).toBe(false)
    expect(pinSchema.safeParse("12345").success).toBe(false)
  })
})

describe("setupPinSchema", () => {
  it("requires both PINs to match", () => {
    expect(setupPinSchema.safeParse({ pin: "1234", confirmPin: "1234" }).success).toBe(true)
  })

  it("rejects mismatched PINs", () => {
    const result = setupPinSchema.safeParse({ pin: "1234", confirmPin: "5678" })
    expect(result.success).toBe(false)
  })
})
