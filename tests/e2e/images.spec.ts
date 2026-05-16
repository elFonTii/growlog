import { test, expect, type Page } from "@playwright/test"
import path from "node:path"
import fs from "node:fs"
import os from "node:os"
import crypto from "node:crypto"
import { createClient } from "@supabase/supabase-js"
import { hashPin } from "../../src/lib/auth/pin"

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=",
  "base64",
)

function tmpPng(name: string): string {
  const p = path.join(os.tmpdir(), `${name}-${Date.now()}.png`)
  fs.writeFileSync(p, PNG_BYTES)
  return p
}

async function makeProfileAndLogin(page: Page): Promise<void> {
  const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const stamp = `${Date.now()}-${Math.floor(Math.random() * 1000)}`
  const displayName = `E2E-${stamp}`
  const email = `e2e-${stamp}@example.test`
  const supabasePassword = crypto.randomBytes(24).toString("hex")
  const pin = "1234"

  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password: supabasePassword,
    email_confirm: true,
  })
  if (createErr) throw createErr
  const userId = created.user!.id

  const pinHash = await hashPin(pin)

  const { error: profileErr } = await admin.from("profiles").insert({
    id: userId,
    display_name: displayName,
    avatar_color: "sage",
    pin_hash: pinHash,
    pin_set_at: new Date().toISOString(),
    sort_order: 999,
  })
  if (profileErr) throw profileErr

  const { error: secretErr } = await admin.from("profile_secrets").insert({
    profile_id: userId,
    supabase_email: email,
    supabase_password: supabasePassword,
  })
  if (secretErr) throw secretErr

  await page.goto("/login")
  await page.getByRole("button", { name: new RegExp(displayName) }).click()
  await page.getByLabel("PIN").fill(pin)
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
  await makeProfileAndLogin(page)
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
  await makeProfileAndLogin(page)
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
  await makeProfileAndLogin(page)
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
  await makeProfileAndLogin(page)
  await createPlant(page, "No-Photo")

  await page.goto("/dashboard")
  await expect(page.getByText(/sin foto hoy/i)).toBeVisible()
})
