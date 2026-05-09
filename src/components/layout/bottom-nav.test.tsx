import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { BottomNav } from "./bottom-nav"

describe("BottomNav", () => {
  it("renders Inicio and Historial links", () => {
    render(<BottomNav />)
    expect(screen.getByRole("link", { name: /inicio/i })).toHaveAttribute("href", "/dashboard")
    expect(screen.getByRole("link", { name: /historial/i })).toHaveAttribute("href", "/history")
  })
})
