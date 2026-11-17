import { requireSession } from "@/core/auth/session";
import { handleRoute, parsePositiveIntParam, readJsonBody } from "@/core/http/route";
import { payWithWompiDirect } from "@/data/payment.repository";
import { directPaymentSchema } from "@/domain/payment-portal-schema";
import { parseSchema } from "@/domain/schemas";

/**
 * Propósito: Paga una reserva propia desde el portal (Nequi, PSE, tarjeta, Bancolombia, QR).
 * El backend valida que la reserva sea del usuario de la sesión.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  return handleRoute(async () => {
    await requireSession();
    const reservationId = parsePositiveIntParam((await context.params).id, "reserva");
    const body = parseSchema(directPaymentSchema, await readJsonBody(request));
    /**
     * Output:
     * @returns DirectPaymentResult — Intento y siguiente paso
     */
    return payWithWompiDirect(`/reservations/${reservationId}/payments/wompi`, body);
  }, "No se pudo iniciar el pago");
}
