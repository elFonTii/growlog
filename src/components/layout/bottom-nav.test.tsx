import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { BottomNav } from "./bottom-nav"

vi.mock("next/navigation", () => ({
  usePathname: () => "/dashboard",
}))

describe("BottomNav", () => {
  it("renders all four nav items", () => {
    render(<BottomNav />)
    expect(screen.getByRole("link", { name: /inicio/i })).toHaveAttribute("href", "/dashboard")
    expect(screen.getByRole("link", { name: /galería/i })).toHaveAttribute("href", "/gallery")
    expect(screen.getByRole("link", { name: /registrar/i })).toHaveAttribute("href", "/log/new")
    expect(screen.getByRole("link", { name: /historial/i })).toHaveAttribute("href", "/history")
  })

  it("marks the active route with an indicator", () => {
    render(<BottomNav />)
    const indicator = screen.getByTestId("active-indicator")
    expect(screen.getByRole("link", { name: /inicio/i })).toContainElement(indicator)
  })
})
