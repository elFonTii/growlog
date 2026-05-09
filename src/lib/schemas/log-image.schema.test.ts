import { describe, it, expect } from "vitest"
import {
  recordImagesInputSchema,
  deleteImageInputSchema,
} from "./log-image.schema"

describe("recordImagesInputSchema", () => {
  const valid = {
    plantId: "550e8400-e29b-41d4-a716-446655440000",
    date: "2026-05-09",
    paths: ["uid/pid/2026-05-09/1.webp"],
    caption: "",
  }

  it("accepts a valid input", () => {
    expect(recordImagesInputSchema.safeParse(valid).success).toBe(true)
  })

  it("rejects a non-uuid plantId", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, plantId: "not-a-uuid" })
    expect(r.success).toBe(false)
  })

  it("rejects a malformed date", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, date: "2026/05/09" })
    expect(r.success).toBe(false)
  })

  it("rejects an empty paths array", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, paths: [] })
    expect(r.success).toBe(false)
  })

  it("rejects more than 20 paths", () => {
    const paths = Array.from({ length: 21 }, (_, i) => `uid/pid/2026-05-09/${i}.webp`)
    const r = recordImagesInputSchema.safeParse({ ...valid, paths })
    expect(r.success).toBe(false)
  })

  it("rejects a caption longer than 200 chars", () => {
    const r = recordImagesInputSchema.safeParse({ ...valid, caption: "a".repeat(201) })
    expect(r.success).toBe(false)
  })

  it("accepts an omitted caption", () => {
    const { plantId, date, paths } = valid
    expect(recordImagesInputSchema.safeParse({ plantId, date, paths }).success).toBe(true)
  })
})

describe("deleteImageInputSchema", () => {
  it("accepts a valid uuid", () => {
    expect(
      deleteImageInputSchema.safeParse({ imageId: "550e8400-e29b-41d4-a716-446655440000" })
        .success,
    ).toBe(true)
  })

  it("rejects a non-uuid", () => {
    expect(deleteImageInputSchema.safeParse({ imageId: "x" }).success).toBe(false)
  })
})
