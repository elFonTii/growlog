import { describe, it, expect } from "vitest"
import { hashPin, verifyPin } from "./pin"

describe("pin hashing", () => {
  it("verifies the correct pin", async () => {
    const hash = await hashPin("1234")
    expect(await verifyPin("1234", hash)).toBe(true)
  })

  it("rejects an incorrect pin", async () => {
    const hash = await hashPin("1234")
    expect(await verifyPin("4321", hash)).toBe(false)
  })

  it("produces a different hash each call (random salt)", async () => {
    const a = await hashPin("1234")
    const b = await hashPin("1234")
    expect(a).not.toBe(b)
  })

  it("rejects malformed stored hashes", async () => {
    expect(await verifyPin("1234", "")).toBe(false)
    expect(await verifyPin("1234", "not-a-hash")).toBe(false)
    expect(await verifyPin("1234", "bcrypt$xx$yy")).toBe(false)
  })
})
