import { requireSession } from "@/core/auth/session";
import { handleRoute } from "@/core/http/route";
import { getWompiPortalConfig } from "@/data/payment.repository";

/**
 * Propósito: Config pública del portal de pagos (llave pública, contratos, bancos PSE).
 */
export async function GET() {
  return handleRoute(async () => {
    await requireSession();
    /**
     * Output:
     * @returns WompiPortalConfig — Sin secretos
     */
    return getWompiPortalConfig();
  }, "No se pudo cargar el portal de pagos");
}
