import { z } from "zod"

const POT_SIZE_RX = /^\s*\d+(\.\d+)?\s*(L|ml)\s*$/i

export const plantCreateSchema = z.object({
  name:        z.string().trim().min(1, "Nombre requerido").max(60),
  genetic:     z.string().trim().min(1, "Genética requerida").max(60),
  pot_size:    z.string().trim().regex(POT_SIZE_RX, 'Formato: "7L", "20L", "500ml"').max(20),
  origin:      z.enum(["seed", "clone"], { message: "Origen requerido" }),
  description: z.string().trim().max(500).optional().or(z.literal("")),
  supplier:    z.string().trim().max(60).optional().or(z.literal("")),
})

export const plantUpdateSchema = plantCreateSchema
export type PlantInput = z.infer<typeof plantCreateSchema>
