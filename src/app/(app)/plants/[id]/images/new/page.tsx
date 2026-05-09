import { notFound } from "next/navigation"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { UploadForm } from "@/components/images/upload-form"

export default async function NewImagePage({ params }: { params: { id: string } }) {
  const supabase = createClient()

  const { data: userResult } = await supabase.auth.getUser()
  if (!userResult.user) notFound()

  const { data: plant } = await supabase
    .from("plants")
    .select("id, name")
    .eq("id", params.id)
    .single()
  if (!plant) notFound()

  return (
    <div className="space-y-6 animate-drift-in">
      <Link
        href={`/plants/${params.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Volver a {plant.name}
      </Link>

      <header className="space-y-1">
        <p className="label-cap text-accent">— Nueva foto</p>
        <h1 className="font-display text-3xl italic">{plant.name}</h1>
      </header>

      <UploadForm plantId={plant.id} userId={userResult.user.id} />
    </div>
  )
}
