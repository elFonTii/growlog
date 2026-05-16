import { test, expect, type Page } from "@playwright/test"

async function registerFreshUser(page: Page): Promise<string> {
  const email = `e2e-plants-${Date.now()}-${Math.floor(Math.random() * 1000)}@example.test`
  const password = "test-password-123!"
  await page.goto("/register")
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Contraseña", { exact: true }).fill(password)
  await page.getByLabel("Confirmar contraseña").fill(password)
  await page.getByRole("button", { name: /crear cuenta/i }).click()
  await page.waitForURL("**/dashboard")
  return email
}

test("user can create a plant and see it on the dashboard", async ({ page }) => {
  await registerFreshUser(page)

  await page.getByRole("link", { name: /nueva planta/i }).click()
  await page.waitForURL("**/plants/new")

  await page.getByLabel(/nombre/i).fill("Planta 1")
  await page.getByLabel(/genética/i).fill("OG Kush")
  await page.getByLabel(/tamaño de maceta/i).fill("7L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()

  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)
  await expect(page.getByText("Planta 1")).toBeVisible()
  await expect(page.getByText("Plántula")).toBeVisible()

  await page.goto("/dashboard")
  await expect(page.getByText("Planta 1")).toBeVisible()
  await expect(page.getByText("OG Kush · 7L")).toBeVisible()
})

test("user can edit a plant", async ({ page }) => {
  await registerFreshUser(page)

  await page.getByRole("link", { name: /agregar la primera/i }).click()
  await page.getByLabel(/nombre/i).fill("Edit Me")
  await page.getByLabel(/genética/i).fill("Girl Scout")
  await page.getByLabel(/tamaño de maceta/i).fill("11L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)

  await page.getByRole("link", { name: /editar/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+\/edit$/)
  await page.getByLabel(/nombre/i).fill("Edited Plant")
  await page.getByRole("button", { name: /guardar cambios/i }).click()

  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)
  await expect(page.getByText("Edited Plant")).toBeVisible()

  await page.goto("/dashboard")
  await expect(page.getByText("Edited Plant")).toBeVisible()
})

test("user can advance a plant's growth phase", async ({ page }) => {
  await registerFreshUser(page)

  await page.getByRole("link", { name: /agregar la primera/i }).click()
  await page.getByLabel(/nombre/i).fill("Phaser")
  await page.getByLabel(/genética/i).fill("White Widow")
  await page.getByLabel(/tamaño de maceta/i).fill("7L")
  await page.getByRole("radio", { name: /semilla/i }).check()
  await page.getByRole("button", { name: /crear planta/i }).click()
  await page.waitForURL(/\/plants\/[0-9a-f-]+$/)

  await expect(page.getByText("Plántula")).toBeVisible()

  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: /pasar a vegetativa/i }).click()

  await expect(page.getByText("Vegetativa")).toBeVisible()
  await expect(page.getByRole("button", { name: /pasar a floración/i })).toBeVisible()
})
