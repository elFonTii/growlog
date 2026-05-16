import { z } from "zod"

export const pinSchema = z
  .string()
  .regex(/^\d{4}$/, "El PIN debe ser de 4 dígitos")

export type PinInput = z.infer<typeof pinSchema>

export const setupPinSchema = z
  .object({
    pin: pinSchema,
    confirmPin: pinSchema,
  })
  .refine((data) => data.pin === data.confirmPin, {
    message: "Los PINs no coinciden",
    path: ["confirmPin"],
  })

export type SetupPinInput = z.infer<typeof setupPinSchema>
