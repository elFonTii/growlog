import { z } from "zod"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export const recordImagesInputSchema = z.object({
  plantId: z.string().uuid(),
  date: z.string().regex(ISO_DATE, "Fecha inválida"),
  paths: z.array(z.string().min(1)).min(1).max(20),
  caption: z.string().trim().max(200).optional().or(z.literal("")),
})

export type RecordImagesInput = z.infer<typeof recordImagesInputSchema>

export const deleteImageInputSchema = z.object({
  imageId: z.string().uuid(),
})

export type DeleteImageInput = z.infer<typeof deleteImageInputSchema>
