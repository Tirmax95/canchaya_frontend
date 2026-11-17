import { requireSession } from "@/core/auth/session";
import { AppError } from "@/core/errors/app-error";
import { handleRoute, parsePositiveIntParam } from "@/core/http/route";
import { getWompiDirectStatus } from "@/data/payment.repository";
import { PAYMENT_REFERENCE_PATTERN } from "@/domain/payment-portal-schema";

/**
 * Propósito: Estado de un pago del portal de una inscripción propia (polling).
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ registrationId: string; reference: string }> },
) {
  return handleRoute(async () => {
    await requireSession();
    const params = await context.params;
    const registrationId = parsePositiveIntParam(params.registrationId, "inscripción");
    if (!PAYMENT_REFERENCE_PATTERN.test(params.reference)) {
      throw new AppError("VALIDATION", "Referencia inválida", 400);
    }
    /**
     * Output:
     * @returns DirectPaymentResult — Estado actual
     */
    return getWompiDirectStatus(
      `/events/registrations/${registrationId}/checkout/${params.reference}/status`,
    );
  }, "No se pudo consultar el pago");
}
