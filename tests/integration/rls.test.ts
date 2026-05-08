import { describe, it, expect, beforeAll, afterAll } from "vitest"
import { createClient, SupabaseClient } from "@supabase/supabase-js"

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!

const admin = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function makeUser(email: string): Promise<{ userId: string; client: SupabaseClient }> {
  const password = "test-password-123!"
  const { data: created, error: createErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  })
  if (createErr) throw createErr

  const client = createClient(SUPABASE_URL, ANON_KEY)
  const { error: signInErr } = await client.auth.signInWithPassword({ email, password })
  if (signInErr) throw signInErr

  return { userId: created.user.id, client }
}

describe("RLS isolation", () => {
  let userA: { userId: string; client: SupabaseClient }
  let userB: { userId: string; client: SupabaseClient }
  let plantA_id: string

  beforeAll(async () => {
    const stamp = Date.now()
    userA = await makeUser(`a-${stamp}@example.test`)
    userB = await makeUser(`b-${stamp}@example.test`)

    const { data, error } = await userA.client
      .from("plants")
      .insert({
        user_id: userA.userId,
        name: "A's Plant",
        genetic: "OG Kush",
        pot_size: "7L",
        origin: "seed",
      })
      .select()
      .single()
    if (error) throw error
    plantA_id = data.id
  })

  afterAll(async () => {
    await admin.auth.admin.deleteUser(userA.userId)
    await admin.auth.admin.deleteUser(userB.userId)
  })

  it("user B cannot SELECT user A's plant", async () => {
    const { data } = await userB.client.from("plants").select("*").eq("id", plantA_id)
    expect(data).toEqual([])
  })

  it("user B cannot INSERT a plant claiming user A's user_id", async () => {
    const { error } = await userB.client.from("plants").insert({
      user_id: userA.userId,
      name: "Spoofed",
      genetic: "X",
      pot_size: "7L",
      origin: "seed",
    })
    expect(error).not.toBeNull()
    expect(error?.message).toMatch(/row-level security|policy/i)
  })

  it("user B cannot UPDATE user A's plant", async () => {
    const { data, error } = await userB.client
      .from("plants")
      .update({ name: "Hacked" })
      .eq("id", plantA_id)
      .select()
    expect(error).toBeNull()
    expect(data).toEqual([])
  })

  it("user B cannot DELETE user A's plant", async () => {
    const { data } = await userB.client.from("plants").delete().eq("id", plantA_id).select()
    expect(data).toEqual([])

    const { data: stillThere } = await admin.from("plants").select("id").eq("id", plantA_id)
    expect(stillThere).toHaveLength(1)
  })
})
