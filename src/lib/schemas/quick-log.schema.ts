import { z } from "zod"

export const quickLogSchema = z.object({
  plantId: z.string().uuid(),
  watered: z.boolean().default(false),
  waterMl: z.number().int().positive().optional(),
  waterType: z.enum(["sweet", "distilled", "osmosis", "tap"]).optional(),
  imagePath: z.string().min(1).optional(),
  caption: z.string().max(280).optional(),
})

export type QuickLogInput = z.infer<typeof quickLogSchema>
