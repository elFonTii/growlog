import Link from "next/link"
import { Camera } from "lucide-react"

export type DayImage = {
  id: string
  signedUrl: string
  caption: string | null
  takenAt: string
}

type Props = {
  plantId: string
  date: string
  images: DayImage[]
}

export function DayStrip({ plantId, date, images }: Props) {
  if (images.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 bg-card/40 p-6 text-center space-y-3">
        <Camera className="size-6 text-muted-foreground mx-auto" strokeWidth={1.5} />
        <p className="text-sm text-muted-foreground">No hay fotos para este día.</p>
        <Link
          href={`/plants/${plantId}/images/new?date=${date}`}
          className="inline-flex items-center text-sm text-accent hover:underline"
        >
          Subir foto
        </Link>
      </div>
    )
  }

  return (
    <ul className="grid grid-cols-3 gap-2" data-testid="day-strip">
      {images.map((img) => (
        <li key={img.id} className="aspect-square rounded-lg overflow-hidden bg-muted/30">
          <a
            href={`#image-${img.id}`}
            data-image-id={img.id}
            className="block w-full h-full"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.signedUrl}
              alt={img.caption ?? ""}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </a>
        </li>
      ))}
    </ul>
  )
}
