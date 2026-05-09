"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { plantCreateSchema, plantUpdateSchema } from "@/lib/schemas/plant.schema"
import { recordImagesInputSchema, deleteImageInputSchema } from "@/lib/schemas/log-image.schema"
import { nextPhase } from "@/lib/plants/phases"
import type { GrowthPhase } from "@/lib/constants/phases"

export type FormState = {
  fieldErrors?: Record<string, string[] | undefined>
  formError?: string
} | null

function parseForm(formData: FormData) {
  return {
    name: String(formData.get("name") ?? ""),
    genetic: String(formData.get("genetic") ?? ""),
    pot_size: String(formData.get("pot_size") ?? ""),
    origin: String(formData.get("origin") ?? ""),
    description: String(formData.get("description") ?? ""),
    supplier: String(formData.get("supplier") ?? ""),
  }
}

export async function createPlant(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = plantCreateSchema.safeParse(parseForm(formData))
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const supabase = createClient()
  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) return { formError: "Sesión inválida" }

  const { data, error } = await supabase
    .from("plants")
    .insert({
      user_id: userResult.user.id,
      name: parsed.data.name,
      genetic: parsed.data.genetic,
      pot_size: parsed.data.pot_size,
      origin: parsed.data.origin,
      description: parsed.data.description || null,
      supplier: parsed.data.supplier || null,
    })
    .select("id")
    .single()

  if (error || !data) return { formError: error?.message ?? "Error al crear la planta" }

  revalidatePath("/dashboard")
  redirect(`/plants/${data.id}`)
}

export async function updatePlant(
  plantId: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = plantUpdateSchema.safeParse(parseForm(formData))
  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const supabase = createClient()
  const { error } = await supabase
    .from("plants")
    .update({
      name: parsed.data.name,
      genetic: parsed.data.genetic,
      pot_size: parsed.data.pot_size,
      origin: parsed.data.origin,
      description: parsed.data.description || null,
      supplier: parsed.data.supplier || null,
    })
    .eq("id", plantId)

  if (error) return { formError: error.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}`)
  redirect(`/plants/${plantId}`)
}

export async function advancePlantPhase(plantId: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = createClient()

  const { data: plant, error: readErr } = await supabase
    .from("plants")
    .select("growth_phase")
    .eq("id", plantId)
    .single()
  if (readErr || !plant) return { ok: false, error: "Planta no encontrada" }

  const next = nextPhase(plant.growth_phase as GrowthPhase)
  if (!next) return { ok: false, error: "La planta ya está en la fase final" }

  const today = new Date().toISOString().slice(0, 10)
  const { error: updErr } = await supabase
    .from("plants")
    .update({ growth_phase: next, phase_started_at: today })
    .eq("id", plantId)
  if (updErr) return { ok: false, error: updErr.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}`)
  return { ok: true }
}

export async function recordImages(input: {
  plantId: string
  date: string
  paths: string[]
  caption?: string
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = recordImagesInputSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: "Datos inválidos" }
  }
  const { plantId, date, paths, caption } = parsed.data

  const supabase = createClient()
  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) return { ok: false, error: "Sesión inválida" }
  const userId = userResult.user.id

  const expectedPrefix = `${userId}/${plantId}/${date}/`
  if (!paths.every((p) => p.startsWith(expectedPrefix))) {
    return { ok: false, error: "Ruta inválida" }
  }

  const { error: upsertErr } = await supabase
    .from("daily_logs")
    .upsert(
      { plant_id: plantId, user_id: userId, log_date: date },
      { onConflict: "plant_id,log_date", ignoreDuplicates: true },
    )
  if (upsertErr) return { ok: false, error: upsertErr.message }

  const { data: logRow, error: logSelectErr } = await supabase
    .from("daily_logs")
    .select("id")
    .eq("plant_id", plantId)
    .eq("log_date", date)
    .single()
  if (logSelectErr || !logRow) {
    return { ok: false, error: logSelectErr?.message ?? "No se pudo crear el registro del día" }
  }

  const trimmedCaption = caption?.trim() || null
  const rows = paths.map((storage_path) => ({
    log_id: logRow.id,
    plant_id: plantId,
    user_id: userId,
    storage_path,
    caption: trimmedCaption,
  }))
  const { error: insertErr } = await supabase.from("log_images").insert(rows)
  if (insertErr) return { ok: false, error: insertErr.message }

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${plantId}/gallery`)
  return { ok: true }
}

export async function deleteImage(input: { imageId: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = deleteImageInputSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Datos inválidos" }
  const { imageId } = parsed.data

  const supabase = createClient()

  const { data: image, error: readErr } = await supabase
    .from("log_images")
    .select("storage_path, plant_id")
    .eq("id", imageId)
    .single()
  if (readErr || !image) return { ok: false, error: "Imagen no encontrada" }

  const { error: delErr } = await supabase.from("log_images").delete().eq("id", imageId)
  if (delErr) return { ok: false, error: delErr.message }

  // Best-effort storage removal; orphans are not user-visible.
  await supabase.storage.from("grow-images").remove([image.storage_path])

  revalidatePath("/dashboard")
  revalidatePath(`/plants/${image.plant_id}/gallery`)
  return { ok: true }
}
