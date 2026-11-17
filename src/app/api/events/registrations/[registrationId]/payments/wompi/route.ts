import { requireSession } from "@/core/auth/session";
import { handleRoute, parsePositiveIntParam, readJsonBody } from "@/core/http/route";
import { payWithWompiDirect } from "@/data/payment.repository";
import { directPaymentSchema } from "@/domain/payment-portal-schema";
import { parseSchema } from "@/domain/schemas";

/**
 * Propósito: Paga una inscripción propia desde el portal. El backend valida que sea del
 * capitán de la sesión.
 */
export async function POST(
  request: Request,
  context: { params: Promise<{ registrationId: string }> },
) {
  return handleRoute(async () => {
    await requireSession();
    const registrationId = parsePositiveIntParam(
      (await context.params).registrationId,
      "inscripción",
    );
    const body = parseSchema(directPaymentSchema, await readJsonBody(request));
    /**
     * Output:
     * @returns DirectPaymentResult — Intento y siguiente paso
     */
    return payWithWompiDirect(`/events/registrations/${registrationId}/checkout/wompi`, body);
  }, "No se pudo iniciar el pago");
}
