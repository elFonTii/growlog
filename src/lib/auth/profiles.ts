import { createAdminClient } from "@/lib/supabase/admin"

export type ProfileSummary = {
  id: string
  displayName: string
  avatarColor: string
  hasPin: boolean
}

export async function listProfiles(): Promise<ProfileSummary[]> {
  const admin = createAdminClient()
  const { data, error } = await admin
    .from("profiles")
    .select("id, display_name, avatar_color, pin_hash, sort_order")
    .order("sort_order", { ascending: true })

  if (error || !data) return []

  return data.map((row) => ({
    id: row.id as string,
    displayName: row.display_name as string,
    avatarColor: row.avatar_color as string,
    hasPin: row.pin_hash != null,
  }))
}
