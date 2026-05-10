"use server"

import { redirect } from "next/navigation"
import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/supabase/server"
import { quickLogSchema } from "@/lib/schemas/quick-log.schema"

export async function saveQuickLog(
  input: unknown,
): Promise<{ ok: false; error: string }> {
  const parsed = quickLogSchema.safeParse(input)
  if (!parsed.success) {
    return { ok: false, error: "Datos inválidos" }
  }

  const { plantId, watered, waterMl, waterType, imagePath, caption } = parsed.data

  const supabase = createClient()
  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) return { ok: false, error: "Sesión inválida" }
  const userId = userResult.user.id

  const today = new Date().toISOString().slice(0, 10)

  // Validate storage path prefix to prevent cross-tenant writes
  if (imagePath) {
    const expectedPrefix = `${userId}/${plantId}/${today}/`
    if (!imagePath.startsWith(expectedPrefix)) {
      return { ok: false, error: "Ruta inválida" }
    }
  }

  // Upsert and return the row id in one round-trip (eliminates race condition)
  const { data: logRow, error: upsertErr } = await supabase
    .from("daily_logs")
    .upsert(
      {
        plant_id: plantId,
        user_id: userId,
        log_date: today,
        watered,
        water_ml: waterMl ?? null,
        water_type: waterType ?? null,
      },
      { onConflict: "plant_id,log_date", ignoreDuplicates: false },
    )
    .select("id")
    .single()
  if (upsertErr || !logRow) return { ok: false, error: upsertErr?.message ?? "Error al guardar el registro" }

  if (imagePath) {
    const { error: imgErr } = await supabase.from("log_images").insert({
      log_id: logRow.id,
      plant_id: plantId,
      user_id: userId,
      storage_path: imagePath,
      caption: caption?.trim() || null,
    })
    if (imgErr) {
      // Best-effort cleanup of the orphaned storage object
      await supabase.storage.from("grow-images").remove([imagePath])
      return { ok: false, error: imgErr.message }
    }
  }

  revalidatePath("/dashboard")
  revalidatePath("/gallery")
  revalidatePath(`/plants/${plantId}`)
  revalidatePath(`/plants/${plantId}/gallery`)
  redirect(`/plants/${plantId}`)
}
