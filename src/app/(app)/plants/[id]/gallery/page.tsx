import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Plus } from "lucide-react"
import { createClient } from "@/lib/supabase/server"
import { GalleryCalendar } from "@/components/images/gallery-calendar"
import { DayStrip, type DayImage } from "@/components/images/day-strip"
import { GalleryClient } from "@/components/images/gallery-client"
import { signImagePaths } from "@/lib/images/signed-urls"
import { parseSelectedDate } from "./_date"

export default async function GalleryPage({
  params,
  searchParams,
}: {
  params: { id: string }
  searchParams: { date?: string }
}) {
  const supabase = createClient()
  const selectedDate = parseSelectedDate(searchParams.date)

  const { data: plant } = await supabase
    .from("plants")
    .select("id, name")
    .eq("id", params.id)
    .single()
  if (!plant) notFound()

  const { data: dateRows } = await supabase
    .from("daily_logs")
    .select("log_date, log_images(id)")
    .eq("plant_id", plant.id)

  const datesWithImages = new Set<string>()
  for (const row of dateRows ?? []) {
    if (Array.isArray(row.log_images) && row.log_images.length > 0) {
      datesWithImages.add(row.log_date)
    }
  }

  const { data: dayRows } = await supabase
    .from("log_images")
    .select("id, storage_path, caption, taken_at, daily_logs!inner(log_date)")
    .eq("plant_id", plant.id)
    .eq("daily_logs.log_date", selectedDate)
    .order("taken_at", { ascending: false })

  const paths = (dayRows ?? []).map((r) => r.storage_path)
  const signed = await signImagePaths(supabase, paths)
  const images: DayImage[] = (dayRows ?? []).map((r) => ({
    id: r.id,
    signedUrl: signed.get(r.storage_path) ?? "",
    caption: r.caption,
    takenAt: r.taken_at,
  }))

  return (
    <div className="space-y-6 animate-drift-in">
      <Link
        href={`/plants/${plant.id}`}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Volver a {plant.name}
      </Link>

      <header className="flex items-end justify-between gap-4">
        <div>
          <p className="label-cap text-accent">— Galería</p>
          <h1 className="font-display text-3xl italic">{plant.name}</h1>
        </div>
        <Link
          href={`/plants/${plant.id}/images/new?date=${selectedDate}`}
          className="inline-flex items-center gap-1 text-sm text-accent hover:underline"
        >
          <Plus className="size-4" />
          Foto
        </Link>
      </header>

      <GalleryCalendar
        plantId={plant.id}
        selectedDate={selectedDate}
        datesWithImages={datesWithImages}
      />

      <GalleryClient images={images}>
        <DayStrip plantId={plant.id} date={selectedDate} images={images} />
      </GalleryClient>
    </div>
  )
}
