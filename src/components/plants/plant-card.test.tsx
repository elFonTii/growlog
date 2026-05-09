import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { PlantCard } from "./plant-card"

const BASE = {
  id: "11111111-1111-1111-1111-111111111111",
  name: "Test",
  genetic: "OG",
  pot_size: "7L",
  growth_phase: "vegetative" as const,
  phase_started_at: "2026-05-01",
}

describe("PlantCard", () => {
  it("renders the today image when hasImageToday is true", () => {
    render(
      <PlantCard
        plant={BASE}
        hasImageToday
        todayImageUrl="https://example.test/today.webp"
      />,
    )
    const img = screen.getByAltText(/foto de hoy/i) as HTMLImageElement
    expect(img.src).toBe("https://example.test/today.webp")
    expect(screen.queryByText(/sin foto hoy/i)).toBeNull()
  })

  it("renders the warning chip when hasImageToday is false", () => {
    render(<PlantCard plant={BASE} hasImageToday={false} />)
    expect(screen.getByText(/sin foto hoy/i)).toBeInTheDocument()
    expect(screen.queryByAltText(/foto de hoy/i)).toBeNull()
  })
})
