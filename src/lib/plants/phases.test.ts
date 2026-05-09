import { describe, it, expect } from "vitest"
import { PHASE_ORDER, nextPhase } from "./phases"

describe("PHASE_ORDER", () => {
  it("is the canonical seedling → harvested order", () => {
    expect(PHASE_ORDER).toEqual([
      "seedling",
      "vegetative",
      "flowering",
      "curing",
      "harvested",
    ])
  })
})

describe("nextPhase", () => {
  it("advances seedling to vegetative", () => {
    expect(nextPhase("seedling")).toBe("vegetative")
  })

  it("advances vegetative to flowering", () => {
    expect(nextPhase("vegetative")).toBe("flowering")
  })

  it("advances flowering to curing", () => {
    expect(nextPhase("flowering")).toBe("curing")
  })

  it("advances curing to harvested", () => {
    expect(nextPhase("curing")).toBe("harvested")
  })

  it("returns null when already harvested (terminal state)", () => {
    expect(nextPhase("harvested")).toBeNull()
  })
})
