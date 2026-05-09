import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { AdvancePhaseButton } from "./advance-phase-button"

describe("AdvancePhaseButton", () => {
  it("renders nothing when current phase is harvested", () => {
    const { container } = render(
      <AdvancePhaseButton plantId="p1" currentPhase="harvested" />,
    )
    expect(container).toBeEmptyDOMElement()
  })

  it("shows the next phase label when on seedling", () => {
    render(<AdvancePhaseButton plantId="p1" currentPhase="seedling" />)
    expect(screen.getByRole("button", { name: /pasar a vegetativa/i })).toBeInTheDocument()
  })

  it("shows the next phase label when on flowering", () => {
    render(<AdvancePhaseButton plantId="p1" currentPhase="flowering" />)
    expect(screen.getByRole("button", { name: /pasar a curado/i })).toBeInTheDocument()
  })
})
