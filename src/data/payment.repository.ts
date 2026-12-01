import { requestAuthedBackend } from "@/core/http/backend-client";
import {
  isAllowedCheckoutUrl,
  isSafeExternalUrl,
  isWompiTokenizationUrl,
  PAYMENT_INTENT_STATUSES,
  type AdminPaymentGateway,
  type AdminPendingIntent,
  type DirectPaymentResult,
  type PublicPaymentIntent,
  type ReservationPaymentContext,
  type WompiNextAction,
  type WompiPortalConfig,
} from "@/domain/payments";

/**
 * Propósito: Contexto de cobro de una reserva propia.
 */
export async function getReservationPaymentContext(
  reservationId: number,
): Promise<ReservationPaymentContext> {
  const payload = await requestAuthedBackend<ReservationPaymentContext>({
    path: `/reservations/${reservationId}/payment`,
  });
  /**
   * Output:
   * @returns ReservationPaymentContext — Reserva, métodos e intento
   */
  return sanitizeCheckoutContext(payload);
}

/**
 * Propósito: Abre el checkout del método elegido.
 */
export async function createReservationCheckout(
  reservationId: number,
  methodId: number,
): Promise<PublicPaymentIntent> {
  const payload = await requestAuthedBackend<PublicPaymentIntent>({
    path: `/reservations/${reservationId}/checkout`,
    method: "POST",
    body: { method_id: methodId },
  });
  /**
   * Output:
   * @returns PublicPaymentIntent — URL o instrucciones
   */
  return sanitizeIntent(payload);
}

/**
 * Propósito: Confirma sandbox / llave en modo prueba.
 */
export async function confirmReservationPaymentLocally(
  reservationId: number,
): Promise<PublicPaymentIntent> {
  const payload = await requestAuthedBackend<PublicPaymentIntent>({
    path: `/reservations/${reservationId}/payments/confirm-local`,
    method: "POST",
  });
  /**
   * Output:
   * @returns PublicPaymentIntent — Intent aprobado
   */
  return sanitizeIntent(payload);
}

/**
 * Propósito: Verifica la transacción al volver de Wompi.
 */
export async function verifyReservationPayment(
  reservationId: number,
  transactionId: string,
): Promise<PublicPaymentIntent> {
  const payload = await requestAuthedBackend<PublicPaymentIntent>({
    path: `/reservations/${reservationId}/payments/verify`,
    method: "POST",
    body: { transaction_id: transactionId },
  });
  /**
   * Output:
   * @returns PublicPaymentIntent — Estado tras consultar Wompi
   */
  return sanitizeIntent(payload);
}

/**
 * Propósito: Catálogo del super admin + transferencias llave pendientes.
 */
export async function listPaymentGateways(): Promise<{
  gateways: AdminPaymentGateway[];
  pendingIntents: AdminPendingIntent[];
}> {
  const payload = await requestAuthedBackend<{
    gateways?: AdminPaymentGateway[];
    pendingIntents?: AdminPendingIntent[];
  }>({ path: "/platform/payments/gateways" });
  /**
   * Output:
   * @returns object — Catálogo y pending manuales
   */
  return {
    gateways: Array.isArray(payload.gateways) ? payload.gateways : [],
    pendingIntents: Array.isArray(payload.pendingIntents) ? payload.pendingIntents : [],
  };
}

/**
 * Propósito: Enciende/apaga pasarela, modo prueba y config pública.
 */
export async function updatePaymentGateway(
  code: string,
  patch: {
    isEnabled?: boolean;
    isTestMode?: boolean;
    publicConfig?: Record<string, string>;
  },
): Promise<void> {
  await requestAuthedBackend({
    path: `/platform/payments/gateways/${encodeURIComponent(code)}`,
    method: "PUT",
    body: {
      is_enabled: patch.isEnabled,
      is_test_mode: patch.isTestMode,
      public_config: patch.publicConfig,
    },
  });
  /**
   * Output:
   * Side effects — Pasarela actualizada
   */
}

/**
 * Propósito: Guarda llaves. Solo envía campos con valor (los vacíos no pisan).
 */
export async function updatePaymentGatewayCredentials(
  code: string,
  credentials: Record<string, string>,
): Promise<void> {
  await requestAuthedBackend({
    path: `/platform/payments/gateways/${encodeURIComponent(code)}/credentials`,
    method: "PUT",
    body: { credentials },
  });
  /**
   * Output:
   * Side effects — Llaves cifradas en el backend
   */
}

/**
 * Propósito: Enciende o apaga un método para el checkout del jugador.
 */
export async function togglePaymentMethod(methodId: number, isEnabled: boolean): Promise<void> {
  await requestAuthedBackend({
    path: `/platform/payments/methods/${methodId}`,
    method: "PUT",
    body: { is_enabled: isEnabled },
  });
  /**
   * Output:
   * Side effects — Flag actualizado
   */
}

/**
 * Propósito: Liquida a mano una transferencia llave/Bre-B.
 */
export async function settleManualPaymentIntent(reference: string): Promise<void> {
  await requestAuthedBackend({
    path: "/platform/payments/intents/settle",
    method: "POST",
    body: { reference },
  });
  /**
   * Output:
   * Side effects — Reserva confirmada
   */
}

/**
 * Propósito: Descarta URLs que no sean Wompi. El backend ya las genera; esto es defensa extra.
 */
export function sanitizeIntent(intent: PublicPaymentIntent): PublicPaymentIntent {
  const status = PAYMENT_INTENT_STATUSES.includes(intent.status) ? intent.status : "error";
  /**
   * Output:
   * @returns PublicPaymentIntent — checkoutUrl allowlisteada
   */
  return {
    ...intent,
    status,
    checkoutUrl: isAllowedCheckoutUrl(intent.checkoutUrl) ? intent.checkoutUrl : null,
  };
}

/**
 * Propósito: Normaliza el contexto por si el backend omite arreglos.
 */
function sanitizeCheckoutContext(payload: ReservationPaymentContext): ReservationPaymentContext {
  /**
   * Output:
   * @returns ReservationPaymentContext — methods e intent seguros
   */
  return {
    ...payload,
    expiresAt: typeof payload.expiresAt === "string" ? payload.expiresAt : null,
    expiredAt: typeof payload.expiredAt === "string" ? payload.expiredAt : null,
    methods: Array.isArray(payload.methods) ? payload.methods : [],
    intent: payload.intent ? sanitizeIntent(payload.intent) : null,
  };
}

/**
 * El backend habla con Wompi (hasta ~8 s por llamada) y, en PSE/Bancolombia/QR, espera a que
 * Wompi entregue la URL del banco o el QR. El timeout por defecto (4 s) cortaría cobros que
 * sí se crearon.
 */
const PORTAL_CONFIG_TIMEOUT_MS = 20_000;
const PORTAL_PAY_TIMEOUT_MS = 45_000;
const PORTAL_STATUS_TIMEOUT_MS = 12_000;

/** Datos del pagador que viajan al backend. La tarjeta solo como token de Wompi. */
export interface DirectPaymentPayload {
  methodId: number;
  acceptTerms: boolean;
  cardToken?: string;
  installments?: number;
  phoneNumber?: string;
  pseBankCode?: string;
  personType?: "natural" | "juridica";
  legalIdType?: string;
  legalId?: string;
  fullName?: string;
}

/**
 * Propósito: Config pública del portal (llave pública, contratos y bancos PSE).
 */
export async function getWompiPortalConfig(): Promise<WompiPortalConfig> {
  const payload = await requestAuthedBackend<WompiPortalConfig>({
    path: "/payments/wompi/portal",
    timeoutMs: PORTAL_CONFIG_TIMEOUT_MS,
  });
  if (
    !isWompiTokenizationUrl(payload.cardTokenizationUrl) ||
    !isSafeExternalUrl(payload.termsUrl) ||
    !isSafeExternalUrl(payload.personalDataUrl) ||
    !/^pub_(test|prod|stagtest)_[A-Za-z0-9]+$/.test(payload.publicKey)
  ) {
    /**
     * Output:
     * @throws Error — Config inesperada: mejor no pintar el portal
     */
    throw new Error("Configuración de pagos inválida");
  }
  /**
   * Output:
   * @returns WompiPortalConfig — Validada
   */
  return {
    publicKey: payload.publicKey,
    environment: payload.environment === "production" ? "production" : "test",
    cardTokenizationUrl: payload.cardTokenizationUrl,
    termsUrl: payload.termsUrl,
    personalDataUrl: payload.personalDataUrl,
    pseBanks: Array.isArray(payload.pseBanks)
      ? payload.pseBanks.filter(
          (bank) => typeof bank?.code === "string" && typeof bank?.name === "string",
        )
      : [],
  };
}

/**
 * Propósito: Crea el cobro en el portal. `basePath` es la ruta del backend del propósito
 * (reserva o inscripción).
 */
export async function payWithWompiDirect(
  basePath: string,
  payload: DirectPaymentPayload,
): Promise<DirectPaymentResult> {
  const result = await requestAuthedBackend<DirectPaymentResult>({
    path: basePath,
    method: "POST",
    timeoutMs: PORTAL_PAY_TIMEOUT_MS,
    body: {
      method_id: payload.methodId,
      accept_terms: payload.acceptTerms,
      card_token: payload.cardToken,
      installments: payload.installments,
      phone_number: payload.phoneNumber,
      pse_bank_code: payload.pseBankCode,
      person_type: payload.personType,
      legal_id_type: payload.legalIdType,
      legal_id: payload.legalId,
      full_name: payload.fullName,
    },
  });
  /**
   * Output:
   * @returns DirectPaymentResult — Saneado
   */
  return sanitizeDirectPayment(result);
}

/**
 * Propósito: Estado de un cobro del portal (el backend consulta a Wompi).
 */
export async function getWompiDirectStatus(path: string): Promise<DirectPaymentResult> {
  const result = await requestAuthedBackend<DirectPaymentResult>({
    path,
    timeoutMs: PORTAL_STATUS_TIMEOUT_MS,
  });
  /**
   * Output:
   * @returns DirectPaymentResult — Saneado
   */
  return sanitizeDirectPayment(result);
}

/**
 * Propósito: Solo pasa redirecciones https y QR en base64; lo demás se trata como espera.
 */
function sanitizeDirectPayment(result: DirectPaymentResult): DirectPaymentResult {
  const action = result.nextAction as Partial<WompiNextAction> | undefined;
  let nextAction: WompiNextAction = { type: "wait" };
  if (action?.type === "redirect" && isSafeExternalUrl((action as { url?: unknown }).url)) {
    nextAction = { type: "redirect", url: (action as { url: string }).url };
  } else if (
    action?.type === "qr" &&
    typeof (action as { imageBase64?: unknown }).imageBase64 === "string" &&
    /^[A-Za-z0-9+/=]+$/.test((action as { imageBase64: string }).imageBase64)
  ) {
    nextAction = { type: "qr", imageBase64: (action as { imageBase64: string }).imageBase64 };
  }
  /**
   * Output:
   * @returns DirectPaymentResult — Intento y siguiente paso seguros
   */
  return {
    intent: sanitizeIntent(result.intent),
    transactionId: typeof result.transactionId === "string" ? result.transactionId : null,
    nextAction,
  };
}
