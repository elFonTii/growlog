import { describe, it, expect } from "vitest"
import { loginSchema, registerSchema } from "./auth.schema"

describe("loginSchema", () => {
  it("accepts a valid email and 8+ char password", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "12345678" })
    expect(result.success).toBe(true)
  })

  it("rejects an invalid email", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "12345678" })
    expect(result.success).toBe(false)
  })

  it("rejects passwords shorter than 8 chars", () => {
    const result = loginSchema.safeParse({ email: "user@example.com", password: "short" })
    expect(result.success).toBe(false)
  })
})

describe("registerSchema", () => {
  it("requires password and confirmPassword to match", () => {
    const result = registerSchema.safeParse({
      email: "user@example.com",
      password: "12345678",
      confirmPassword: "12345678",
    })
    expect(result.success).toBe(true)
  })

  it("rejects mismatched passwords", () => {
    const result = registerSchema.safeParse({
      email: "user@example.com",
      password: "12345678",
      confirmPassword: "different",
    })
    expect(result.success).toBe(false)
  })
})
