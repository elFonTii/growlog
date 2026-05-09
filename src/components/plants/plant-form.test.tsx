import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import { PlantForm } from "./plant-form"

const noopAction = vi.fn(async () => null)

describe("PlantForm", () => {
  it("renders all fields in create mode with empty values", () => {
    render(<PlantForm mode="create" action={noopAction} />)
    expect(screen.getByLabelText(/nombre/i)).toHaveValue("")
    expect(screen.getByLabelText(/genética/i)).toHaveValue("")
    expect(screen.getByLabelText(/tamaño de maceta/i)).toHaveValue("")
    expect(screen.getByLabelText(/descripción/i)).toHaveValue("")
    expect(screen.getByLabelText(/proveedor/i)).toHaveValue("")
    expect(screen.getByRole("radio", { name: /semilla/i })).not.toBeChecked()
    expect(screen.getByRole("radio", { name: /clon/i })).not.toBeChecked()
    expect(screen.getByRole("button", { name: /crear planta/i })).toBeInTheDocument()
  })

  it("renders the edit submit label in edit mode and pre-fills defaults", () => {
    render(
      <PlantForm
        mode="edit"
        action={noopAction}
        defaultValues={{
          name: "Planta 1",
          genetic: "OG Kush",
          pot_size: "7L",
          origin: "seed",
          description: "Bonita",
          supplier: "Local",
        }}
      />,
    )
    expect(screen.getByLabelText(/nombre/i)).toHaveValue("Planta 1")
    expect(screen.getByLabelText(/genética/i)).toHaveValue("OG Kush")
    expect(screen.getByLabelText(/tamaño de maceta/i)).toHaveValue("7L")
    expect(screen.getByLabelText(/descripción/i)).toHaveValue("Bonita")
    expect(screen.getByLabelText(/proveedor/i)).toHaveValue("Local")
    expect(screen.getByRole("radio", { name: /semilla/i })).toBeChecked()
    expect(screen.getByRole("button", { name: /guardar cambios/i })).toBeInTheDocument()
  })

  it("renders inline error messages from server state", () => {
    const errAction = vi.fn(async () => ({
      fieldErrors: { name: ["Nombre requerido"], pot_size: ['Formato: "7L", "20L", "500ml"'] },
    }))
    render(<PlantForm mode="create" action={errAction} initialState={{ fieldErrors: { name: ["Nombre requerido"] } }} />)
    expect(screen.getByText("Nombre requerido")).toBeInTheDocument()
  })
})
