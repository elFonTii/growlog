import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent } from "@testing-library/react"
import { ImageViewer } from "./image-viewer"

// eslint-disable-next-line @typescript-eslint/no-unused-vars
const deleteMock = vi.fn(async (_arg: unknown) => ({ ok: true as const }))

vi.mock("@/app/(app)/plants/_actions", () => ({
  deleteImage: (arg: unknown) => deleteMock(arg),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

beforeEach(() => {
  deleteMock.mockClear()
  vi.spyOn(window, "confirm").mockReturnValue(true)
})

const IMAGE = {
  id: "abc",
  signedUrl: "https://example.test/x.webp",
  caption: "hola",
  takenAt: "2026-05-09T12:00:00Z",
}

describe("ImageViewer", () => {
  it("renders nothing when no image is open", () => {
    render(<ImageViewer image={null} onClose={() => {}} />)
    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("renders the image and caption when open", () => {
    render(<ImageViewer image={IMAGE} onClose={() => {}} />)
    expect(screen.getByRole("dialog")).toBeInTheDocument()
    expect(screen.getByAltText("hola")).toHaveAttribute("src", IMAGE.signedUrl)
  })

  it("calls deleteImage with the image id after confirm", async () => {
    const onClose = vi.fn()
    render(<ImageViewer image={IMAGE} onClose={onClose} />)
    fireEvent.click(screen.getByRole("button", { name: /eliminar/i }))
    await screen.findByRole("dialog") // still mounted until close
    expect(deleteMock).toHaveBeenCalledWith({ imageId: "abc" })
  })
})
