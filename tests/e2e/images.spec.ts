import { test, expect, type Page } from "@playwright/test"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"

const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=",
  "base64",
)

function tmpPng(name: string): string {
  const p = path.join(os.tmpdir(), `${name}-${Date.now()}.png`)
  fs.writeFileSync(p, PNG_BYTES)
  return p
}

async function registerFreshUser(page: Page): Promise<void> {
  const email = `e2e-img-${Date.now()}-${Math.floor(Math.random() * 1000)}@example.test`
  const password = "test-password-123!"
  await page.goto("/register")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByLabel("Confirmar contraseña").fill(password)
  await page.getByRole("button", { name: /crear cuenta/i }).click()
  await page.waitForURL("**/dashboard")
}

async function createPlant(page: Page, name: string) {
  await page.getByRole("link", { name: /agregar la primera|nueva planta|sembrar la primera/i }).click()
  await page.getByLabel(/nombre/i).fill(name)
  await page.getByLabel(/genética/i).fill("OG")
  await page.getByLabel(/tamaño de maceta/i).fill("7L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)
}

test("upload + gallery + dashboard reflects today image", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "Foto-Hoy")

  await page.getByRole("link", { name: /^foto$/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+\/images\/new$/)

  await page.getByLabel(/fotos/i).setInputFiles([tmpPng("a"), tmpPng("b")])
  await page.getByRole("button", { name: /subir/i }).click()

  await page.waitForURL(/\/plants\/[0-9a-f-]+\/gallery/)
  const tiles = page.locator('[data-testid="day-strip"] img')
  await expect(tiles).toHaveCount(2)

  await page.goto("/dashboard")
  await expect(page.getByAltText("Foto de hoy").first()).toBeVisible()
  await expect(page.getByText(/sin foto hoy/i)).toHaveCount(0)
})

test("backdated upload appears under that date", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "Backdate")

  const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10)

  await page.getByRole("link", { name: /^foto$/i }).click()
  await page.getByLabel(/fecha/i).fill(yesterday)
  await page.getByLabel(/fotos/i).setInputFiles([tmpPng("y")])
  await page.getByRole("button", { name: /subir/i }).click()

  await page.waitForURL(new RegExp(`/gallery\\?date=${yesterday}`))
  await expect(page.locator('[data-testid="day-strip"] img')).toHaveCount(1)

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})

test("delete an image removes it and resurfaces the warning", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "Delete-Me")

  await page.getByRole("link", { name: /^foto$/i }).click()
  await page.getByLabel(/fotos/i).setInputFiles([tmpPng("d")])
  await page.getByRole("button", { name: /subir/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+\/gallery/)

  await page.locator('[data-testid="day-strip"] a').first().click()
  page.once("dialog", (d) => d.accept())
  await page.getByRole("button", { name: /eliminar/i }).click()

  await expect(page.locator('[data-testid="day-strip"] a')).toHaveCount(0)

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})

test("no upload shows missing-today warning on dashboard", async ({ page }) => {
  await registerFreshUser(page)
  await createPlant(page, "No-Photo")

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})
