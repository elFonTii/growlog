import { ProfilePicker } from "@/components/auth/profile-picker"
import { listProfiles } from "@/lib/auth/profiles"

export const dynamic = "force-dynamic"

export default async function LoginPage() {
  const profiles = await listProfiles()
  return <ProfilePicker profiles={profiles} />
}
