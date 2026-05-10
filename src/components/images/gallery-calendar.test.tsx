import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { GalleryCalendar } from "./gallery-calendar"

const pushMock = vi.fn()
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}))

beforeEach(() => {
  pushMock.mockClear()
})

const PLANT_ID = "550e8400-e29b-41d4-a716-446655440000"

describe("GalleryCalendar", () => {
  it("marks dates that have images", () => {
    render(
      <GalleryCalendar
        plantId={PLANT_ID}
        selectedDate="2026-05-09"
        datesWithImages={new Set(["2026-05-03", "2026-05-09"])}
      />,
    )
    const day3 = screen.getByRole("button", { name: /3 de mayo/i })
    const day4 = screen.getByRole("button", { name: /4 de mayo/i })
    expect(day3.getAttribute("data-has-images")).toBe("true")
    expect(day4.getAttribute("data-has-images")).toBe("false")
  })

  it("highlights the selected day", () => {
    render(
      <GalleryCalendar
        plantId={PLANT_ID}
        selectedDate="2026-05-09"
        datesWithImages={new Set()}
      />,
    )
    const day9 = screen.getByRole("button", { name: /9 de mayo/i })
    expect(day9.getAttribute("data-selected")).toBe("true")
  })

  it("pushes ?date= when a day is clicked", () => {
    render(
      <GalleryCalendar
        plantId={PLANT_ID}
        selectedDate="2026-05-09"
        datesWithImages={new Set()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /3 de mayo/i }))
    expect(pushMock).toHaveBeenCalledWith(`/plants/${PLANT_ID}/gallery?date=2026-05-03`, {
      scroll: false,
    })
  })

  it("routes to /gallery?date= when no plantId", () => {
    render(
      <GalleryCalendar
        selectedDate="2026-05-09"
        datesWithImages={new Set()}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: /3 de mayo/i }))
    expect(pushMock).toHaveBeenCalledWith("/gallery?date=2026-05-03", {
      scroll: false,
    })
  })
})
