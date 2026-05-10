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

  // Upsert daily log — update irrigation fields on conflict
  const { error: upsertErr } = await supabase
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
  if (upsertErr) return { ok: false, error: upsertErr.message }

  if (imagePath) {
    const { data: logRow, error: logErr } = await supabase
      .from("daily_logs")
      .select("id")
      .eq("plant_id", plantId)
      .eq("log_date", today)
      .single()
    if (logErr || !logRow) {
      return { ok: false, error: "No se pudo vincular la foto al registro" }
    }

    const { error: imgErr } = await supabase.from("log_images").insert({
      log_id: logRow.id,
      plant_id: plantId,
      user_id: userId,
      storage_path: imagePath,
      caption: caption?.trim() || null,
    })
    if (imgErr) return { ok: false, error: imgErr.message }
  }

  revalidatePath("/dashboard")
  revalidatePath("/gallery")
  revalidatePath(`/plants/${plantId}`)
  revalidatePath(`/plants/${plantId}/gallery`)
  redirect(`/plants/${plantId}`)
}
