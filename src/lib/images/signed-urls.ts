import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/supabase/types"

const BUCKET = "grow-images"
const ONE_HOUR = 60 * 60

export async function signImagePaths(
  supabase: SupabaseClient<Database>,
  paths: string[],
): Promise<Map<string, string>> {
  if (paths.length === 0) return new Map()
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrls(paths, ONE_HOUR)
  if (error || !data) return new Map()
  const out = new Map<string, string>()
  for (const item of data) {
    if (item.path && item.signedUrl) out.set(item.path, item.signedUrl)
  }
  return out
}
