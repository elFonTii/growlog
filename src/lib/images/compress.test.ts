import { describe, it, expect, vi, beforeEach } from "vitest"

vi.mock("browser-image-compression", () => ({
  default: vi.fn(async (file: File) => new File([file], file.name + ".webp", { type: "image/webp" })),
}))

import imageCompression from "browser-image-compression"
import { compressToWebP } from "./compress"

describe("compressToWebP", () => {
  beforeEach(() => {
    vi.mocked(imageCompression).mockClear()
  })

  it("calls browser-image-compression with the configured options", async () => {
    const file = new File(["x"], "photo.jpg", { type: "image/jpeg" })
    await compressToWebP(file)
    expect(imageCompression).toHaveBeenCalledWith(file, {
      maxWidthOrHeight: 1600,
      fileType: "image/webp",
      initialQuality: 0.82,
      useWebWorker: true,
    })
  })

  it("returns the compressed file from the underlying lib", async () => {
    const file = new File(["x"], "photo.jpg", { type: "image/jpeg" })
    const out = await compressToWebP(file)
    expect(out.type).toBe("image/webp")
    expect(out.name).toBe("photo.jpg.webp")
  })
})
