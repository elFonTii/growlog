"use server"

import { createClient as createServerClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { hashPin, verifyPin } from "@/lib/auth/pin"
import { pinSchema, setupPinSchema } from "@/lib/schemas/auth.schema"

export type ActionResult = { ok: true } | { ok: false; error: string }

async function fetchSecret(profileId: string) {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from("profile_secrets")
    .select("supabase_email, supabase_password")
    .eq("profile_id", profileId)
    .single()
  if (error || !data) return null
  return data as { supabase_email: string; supabase_password: string }
}

async function signInServerSide(email: string, password: string): Promise<boolean> {
  const server = createServerClient()
  const { error } = await server.auth.signInWithPassword({ email, password })
  return !error
}

export async function loginWithPinAction(profileId: string, pin: string): Promise<ActionResult> {
  if (!pinSchema.safeParse(pin).success) {
    return { ok: false, error: "PIN inválido" }
  }

  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from("profiles")
    .select("id, pin_hash")
    .eq("id", profileId)
    .single()
  if (error || !profile || !profile.pin_hash) {
    return { ok: false, error: "Perfil no disponible" }
  }

  const valid = await verifyPin(pin, profile.pin_hash as string)
  if (!valid) return { ok: false, error: "PIN incorrecto" }

  const secret = await fetchSecret(profileId)
  if (!secret) return { ok: false, error: "Configuración del perfil incompleta" }

  const signedIn = await signInServerSide(secret.supabase_email, secret.supabase_password)
  if (!signedIn) return { ok: false, error: "No se pudo iniciar sesión" }

  return { ok: true }
}

export async function setupPinAction(
  profileId: string,
  pin: string,
  confirmPin: string,
): Promise<ActionResult> {
  const parsed = setupPinSchema.safeParse({ pin, confirmPin })
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" }
  }

  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from("profiles")
    .select("id, pin_hash")
    .eq("id", profileId)
    .single()
  if (error || !profile) return { ok: false, error: "Perfil no encontrado" }
  if (profile.pin_hash) return { ok: false, error: "El PIN ya está configurado" }

  const hash = await hashPin(pin)
  const { error: updateErr } = await admin
    .from("profiles")
    .update({ pin_hash: hash, pin_set_at: new Date().toISOString() })
    .eq("id", profileId)
  if (updateErr) return { ok: false, error: "No se pudo guardar el PIN" }

  const secret = await fetchSecret(profileId)
  if (!secret) return { ok: false, error: "Configuración del perfil incompleta" }

  const signedIn = await signInServerSide(secret.supabase_email, secret.supabase_password)
  if (!signedIn) return { ok: false, error: "PIN guardado, pero no se pudo iniciar sesión" }

  return { ok: true }
}
