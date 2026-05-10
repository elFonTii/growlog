import { createClient } from "@/lib/supabase/server"
import { GalleryCalendar } from "@/components/images/gallery-calendar"
import { DayStrip, type DayImage } from "@/components/images/day-strip"
import { GalleryClient } from "@/components/images/gallery-client"
import { signImagePaths } from "@/lib/images/signed-urls"
import { parseSelectedDate } from "./_date"

export default async function GlobalGalleryPage({
  searchParams,
}: {
  searchParams: { date?: string }
}) {
  const supabase = createClient()
  const selectedDate = parseSelectedDate(searchParams.date)

  // Collect all dates that have any image across all plants
  const { data: dateRows } = await supabase
    .from("daily_logs")
    .select("log_date, log_images(id)")

  const datesWithImages = new Set<string>()
  for (const row of dateRows ?? []) {
    if (Array.isArray(row.log_images) && row.log_images.length > 0) {
      datesWithImages.add(row.log_date)
    }
  }

  // Images for the selected date across all plants
  const { data: dayRows } = await supabase
    .from("log_images")
    .select("id, storage_path, caption, taken_at, plant_id, plants!inner(name), daily_logs!inner(log_date)")
    .eq("daily_logs.log_date", selectedDate)
    .order("plant_id", { ascending: true })
    .order("taken_at", { ascending: false })

  const allPaths = (dayRows ?? []).map((r) => r.storage_path)
  const signed = await signImagePaths(supabase, allPaths)

  // Group images by plant, sorted alphabetically by plant name
  type PlantSection = { plantId: string; plantName: string; images: DayImage[] }
  const sectionsMap = new Map<string, PlantSection>()
  for (const row of dayRows ?? []) {
    const plant = Array.isArray(row.plants) ? row.plants[0] : (row.plants as { name: string } | null)
    if (!sectionsMap.has(row.plant_id)) {
      sectionsMap.set(row.plant_id, {
        plantId: row.plant_id,
        plantName: plant?.name ?? row.plant_id,
        images: [],
      })
    }
    sectionsMap.get(row.plant_id)!.images.push({
      id: row.id,
      signedUrl: signed.get(row.storage_path) ?? "",
      caption: row.caption,
      takenAt: row.taken_at,
    })
  }
  const sections = Array.from(sectionsMap.values()).sort((a, b) =>
    a.plantName.localeCompare(b.plantName),
  )

  return (
    <div className="space-y-6 animate-drift-in">
      <header>
        <p className="label-cap text-accent">— Galería</p>
        <h1 className="font-display text-3xl italic">Todas las plantas</h1>
      </header>

      <GalleryCalendar selectedDate={selectedDate} datesWithImages={datesWithImages} />

      {sections.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-8">
          Sin fotos para este día.
        </p>
      ) : (
        <div className="space-y-8">
          {sections.map((section) => (
            <section key={section.plantId} className="space-y-3">
              <h2 className="font-display text-xl italic">{section.plantName}</h2>
              <GalleryClient images={section.images}>
                <DayStrip plantId={section.plantId} date={selectedDate} images={section.images} />
              </GalleryClient>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
