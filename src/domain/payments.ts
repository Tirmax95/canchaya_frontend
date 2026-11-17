export const PAYMENT_INTENT_STATUSES = [
  "pending",
  "approved",
  "declined",
  "voided",
  "error",
  "expired",
] as const;
export type PaymentIntentStatus = (typeof PAYMENT_INTENT_STATUSES)[number];

export type CheckoutMode = "redirect" | "in_app";

export interface PaymentInstructions {
  title: string;
  steps: string[];
  destinationLabel?: string;
  destinationValue?: string;
}

export interface PublicPaymentMethod {
  methodId: number;
  code: string;
  displayName: string;
  description: string;
  gatewayCode: string;
  gatewayName: string;
  adapter: string;
  checkoutMode: CheckoutMode;
  sortOrder: number;
}

export interface PublicPaymentIntent {
  reference: string;
  status: PaymentIntentStatus;
  methodCode: string;
  gatewayCode: string;
  adapter: string;
  checkoutMode: CheckoutMode;
  checkoutUrl: string | null;
  instructions: PaymentInstructions | null;
  canConfirmLocally: boolean;
}

export interface ReservationPaymentContext {
  reservationId: number;
  status: string;
  startTime: string;
  endTime: string;
  amountPesos: number;
  fieldName: string;
  establishmentName: string;
  /** Hasta cuándo la reserva pendiente aparta el horario; null = no vence. */
  expiresAt: string | null;
  /** Cuándo se canceló por vencida; null si no venció. */
  expiredAt: string | null;
  methods: PublicPaymentMethod[];
  intent: PublicPaymentIntent | null;
}

export interface AdminCredentialField {
  key: string;
  label: string;
  inputType: "text" | "password";
  required: boolean;
  placeholder?: string;
  helpText?: string;
  isSet: boolean;
  hint: string;
}

export interface AdminPublicConfigField {
  key: string;
  label: string;
  required: boolean;
  helpText?: string;
}

export interface AdminPaymentMethod {
  methodId: number;
  code: string;
  displayName: string;
  description: string;
  isEnabled: boolean;
  sortOrder: number;
}

export interface AdminPaymentGateway {
  gatewayId: number;
  code: string;
  displayName: string;
  description: string;
  adapter: string;
  isEnabled: boolean;
  isTestMode: boolean;
  isReady: boolean;
  sortOrder: number;
  credentialFields: AdminCredentialField[];
  publicConfigFields: AdminPublicConfigField[];
  publicConfig: Record<string, string>;
  methods: AdminPaymentMethod[];
}

export interface AdminPendingIntent {
  reference: string;
  purposeId: number;
  userId: number;
  gatewayCode: string;
  methodCode: string;
  amountInCents: number;
}

export const PAYMENT_METHOD_ICON: Record<string, string> = {
  card: "M3 8h18v10H3V8Zm2 3h4m8-7H7l-2 4h14l-2-4Z",
  pse: "M4 10h16M4 14h10M8 6v12m8-12v12",
  nequi: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 4v10",
  llave: "M8 14a4 4 0 1 1 3.5-6H21v3h-2v2h-2v2h-3.5A4 4 0 0 1 8 14Z",
  sandbox: "M12 3 4 7l8 4 8-4-8-4Zm-8 10 8 4 8-4",
  bancolombia_transfer: "M3 10 12 4l9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18",
  bancolombia_qr: "M4 4h6v6H4V4Zm10 0h6v6h-6V4ZM4 14h6v6H4v-6Zm10 0h2v2h-2v-2Zm4 0h2v6h-6v-2h4v-4Z",
};

/**
 * Propósito: True si la URL es el Web Checkout de Wompi (evita open redirect).
 */
export function isAllowedCheckoutUrl(checkoutUrl: string | null): boolean {
  /**
   * Output:
   * @returns boolean — Solo https://checkout.wompi.co/
   */
  return Boolean(checkoutUrl?.startsWith("https://checkout.wompi.co/"));
}

/** Medios que el portal de CanchaYa cobra directo con la API de Wompi. */
export const WOMPI_DIRECT_METHOD_CODES = [
  "card",
  "nequi",
  "pse",
  "bancolombia_transfer",
  "bancolombia_qr",
] as const;
export type WompiDirectMethodCode = (typeof WOMPI_DIRECT_METHOD_CODES)[number];

export const PSE_LEGAL_ID_TYPES = ["CC", "CE", "NIT", "PP", "TI"] as const;

export interface PseBank {
  code: string;
  name: string;
}

export interface WompiPortalConfig {
  publicKey: string;
  environment: "test" | "production";
  cardTokenizationUrl: string;
  termsUrl: string;
  personalDataUrl: string;
  pseBanks: PseBank[];
}

export type WompiNextAction =
  | { type: "redirect"; url: string }
  | { type: "qr"; imageBase64: string }
  | { type: "wait" };

export interface DirectPaymentResult {
  intent: PublicPaymentIntent;
  transactionId: string | null;
  nextAction: WompiNextAction;
}

/**
 * Propósito: True si el medio elegido se paga en el portal propio (y no en el checkout
 * genérico de Wompi ni por transferencia manual).
 */
export function isWompiDirectMethod(method: Pick<PublicPaymentMethod, "code" | "adapter">): boolean {
  /**
   * Output:
   * @returns boolean — Solo medios Wompi soportados por la API
   */
  return (
    method.adapter === "wompi" &&
    (WOMPI_DIRECT_METHOD_CODES as readonly string[]).includes(method.code)
  );
}

/**
 * Propósito: URL https absoluta (banco de PSE, Bancolombia o contratos de Wompi). Evita
 * redirigir a `javascript:` u otros esquemas si el backend devolviera algo raro.
 */
export function isSafeExternalUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048) {
    /**
     * Output:
     * @returns false — No es una URL utilizable
     */
    return false;
  }
  try {
    const url = new URL(value);
    /**
     * Output:
     * @returns boolean — True con https y host
     */
    return url.protocol === "https:" && url.hostname.length > 0;
  } catch {
    /**
     * Output:
     * @returns false — URL mal formada
     */
    return false;
  }
}

/**
 * Propósito: Solo los endpoints de tokenización de Wompi. La tarjeta viaja directo del
 * navegador a Wompi; nunca a otro host.
 */
export function isWompiTokenizationUrl(value: string): boolean {
  /**
   * Output:
   * @returns boolean — True para sandbox o producción de Wompi
   */
  return (
    value === "https://sandbox.wompi.co/v1/tokens/cards" ||
    value === "https://production.wompi.co/v1/tokens/cards"
  );
}

/**
 * Propósito: Verificación Luhn del número de tarjeta antes de enviarlo a Wompi.
 */
export function isValidCardNumber(rawNumber: string): boolean {
  const digits = rawNumber.replace(/\D/g, "");
  if (digits.length < 13 || digits.length > 19) {
    /**
     * Output:
     * @returns false — Largo inválido
     */
    return false;
  }
  let sum = 0;
  let shouldDouble = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (shouldDouble) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    shouldDouble = !shouldDouble;
  }
  /**
   * Output:
   * @returns boolean — True si pasa Luhn
   */
  return sum % 10 === 0;
}

/**
 * Propósito: Celular colombiano sin +57, espacios ni guiones.
 */
export function normalizeColombianMobile(raw: string): string {
  /**
   * Output:
   * @returns string — Dígitos limpios
   */
  return raw.replace(/[\s()-]/g, "").replace(/^\+?57/, "");
}

/**
 * Propósito: Fecha de vencimiento MM/AA vigente.
 */
export function parseCardExpiry(
  raw: string,
  now: Date = new Date(),
): { month: string; year: string } | null {
  const match = /^(\d{2})\s*\/?\s*(\d{2})$/.exec(raw.trim());
  if (!match) {
    /**
     * Output:
     * @returns null — Formato distinto de MM/AA
     */
    return null;
  }
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) {
    /**
     * Output:
     * @returns null — Mes inválido
     */
    return null;
  }
  const isExpired =
    year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1);
  /**
   * Output:
   * @returns object | null — Mes y año de dos dígitos si sigue vigente
   */
  return isExpired ? null : { month: match[1], year: match[2] };
}

/**
 * Propósito: Tipo MIME del QR que entrega Wompi en base64 (PNG o SVG por la firma inicial).
 * Un SVG dentro de `<img>` no ejecuta scripts.
 */
export function qrImageMimeType(imageBase64: string): string {
  /**
   * Output:
   * @returns string — image/svg+xml, image/jpeg o image/png por defecto
   */
  if (imageBase64.startsWith("PHN2Zy") || imageBase64.startsWith("PD94")) return "image/svg+xml";
  if (imageBase64.startsWith("/9j/")) return "image/jpeg";
  return "image/png";
}
