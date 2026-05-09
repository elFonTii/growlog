import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { UploadForm } from "./upload-form"

const uploadMock = vi.fn(async () => ({ data: { path: "ok" }, error: null }))
const compressMock = vi.fn(async (f: File) => f)
// eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
const recordMock = vi.fn(async (_arg?: any) => ({ ok: true as const }))
const pushMock = vi.fn()

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    storage: {
      from: () => ({ upload: uploadMock }),
    },
  }),
}))

vi.mock("@/lib/images/compress", () => ({
  compressToWebP: (f: File) => compressMock(f),
}))

vi.mock("@/app/(app)/plants/_actions", () => ({
  recordImages: (arg: unknown) => recordMock(arg),
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock }),
}))

const PLANT_ID = "550e8400-e29b-41d4-a716-446655440000"
const USER_ID = "550e8400-e29b-41d4-a716-446655440001"

function makeFile(name: string): File {
  return new File(["x"], name, { type: "image/jpeg" })
}

beforeEach(() => {
  uploadMock.mockClear()
  compressMock.mockClear()
  recordMock.mockClear()
  pushMock.mockClear()
})

describe("UploadForm", () => {
  it("compresses each file, uploads to storage, and calls recordImages with the collected paths", async () => {
    render(<UploadForm plantId={PLANT_ID} userId={USER_ID} />)

    const input = screen.getByLabelText(/foto/i) as HTMLInputElement
    fireEvent.change(input, { target: { files: [makeFile("a.jpg"), makeFile("b.jpg")] } })

    fireEvent.click(screen.getByRole("button", { name: /subir/i }))

    await waitFor(() => expect(recordMock).toHaveBeenCalledTimes(1))

    expect(compressMock).toHaveBeenCalledTimes(2)
    expect(uploadMock).toHaveBeenCalledTimes(2)

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const callArg = (recordMock.mock.calls as any)[0][0] as {
      plantId: string
      date: string
      paths: string[]
    }
    expect(callArg.plantId).toBe(PLANT_ID)
    expect(callArg.paths).toHaveLength(2)
    callArg.paths.forEach((p) =>
      expect(p.startsWith(`${USER_ID}/${PLANT_ID}/${callArg.date}/`)).toBe(true),
    )
  })

  it("does not call recordImages if any storage upload fails", async () => {
    uploadMock.mockResolvedValueOnce({ data: null as never, error: { message: "boom" } as never })

    render(<UploadForm plantId={PLANT_ID} userId={USER_ID} />)

    const input = screen.getByLabelText(/foto/i) as HTMLInputElement
    fireEvent.change(input, { target: { files: [makeFile("a.jpg")] } })
    fireEvent.click(screen.getByRole("button", { name: /subir/i }))

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/no se pudo subir/i),
    )
    expect(recordMock).not.toHaveBeenCalled()
  })

  it("redirects to the gallery for the chosen date on success", async () => {
    render(<UploadForm plantId={PLANT_ID} userId={USER_ID} />)

    const dateInput = screen.getByLabelText(/fecha/i) as HTMLInputElement
    fireEvent.change(dateInput, { target: { value: "2026-05-01" } })

    const fileInput = screen.getByLabelText(/foto/i) as HTMLInputElement
    fireEvent.change(fileInput, { target: { files: [makeFile("a.jpg")] } })

    fireEvent.click(screen.getByRole("button", { name: /subir/i }))

    await waitFor(() => expect(pushMock).toHaveBeenCalled())
    expect(pushMock).toHaveBeenCalledWith(`/plants/${PLANT_ID}/gallery?date=2026-05-01`)
  })
})
