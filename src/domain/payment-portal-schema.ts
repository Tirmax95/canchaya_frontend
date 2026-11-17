import { PSE_LEGAL_ID_TYPES } from "@/domain/payments";
import { z } from "zod";

/** Referencia de un intento de pago (`RSV-12-a1b2c3d4e5f6`, `EVT-…`). */
export const PAYMENT_REFERENCE_PATTERN = /^[A-Z]{3}-\d{1,10}-[0-9a-f]{12}$/;

/**
 * Cuerpo que el navegador manda al BFF para pagar en el portal. El monto nunca viaja:
 * lo calcula el backend a partir de la reserva o la inscripción.
 */
export const directPaymentSchema = z.object({
  methodId: z.number().int().positive(),
  acceptTerms: z.literal(true, { message: "Debes aceptar los términos de Wompi" }),
  cardToken: z
    .string()
    .regex(/^tok_(test|prod|stagtest)_[A-Za-z0-9_]{4,120}$/, "Tarjeta inválida")
    .optional(),
  installments: z.number().int().min(1).max(36).optional(),
  phoneNumber: z.string().max(20).optional(),
  pseBankCode: z.string().regex(/^\d{1,10}$/, "Banco inválido").optional(),
  personType: z.enum(["natural", "juridica"]).optional(),
  legalIdType: z.enum(PSE_LEGAL_ID_TYPES).optional(),
  legalId: z.string().max(24).optional(),
  fullName: z.string().max(80).optional(),
});

export type DirectPaymentInput = z.infer<typeof directPaymentSchema>;
