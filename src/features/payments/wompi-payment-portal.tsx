"use client";

import { useI18n } from "@/core/i18n/provider";
import {
  isValidCardNumber,
  isWompiTokenizationUrl,
  normalizeColombianMobile,
  parseCardExpiry,
  PSE_LEGAL_ID_TYPES,
  qrImageMimeType,
  type DirectPaymentResult,
  type PublicPaymentMethod,
  type WompiNextAction,
  type WompiPortalConfig,
} from "@/domain/payments";
import { Alert } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/input";
import { Spinner } from "@/shared/ui/spinner";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";

const STATUS_POLL_INTERVAL_MS = 4_000;
/** ≈5 minutos: Nequi vence antes; el QR puede tardar más en escanearse. */
const STATUS_POLL_MAX_ATTEMPTS = 75;
const COLOMBIAN_MOBILE_PATTERN = /^3\d{9}$/;
const LEGAL_ID_PATTERN = /^[A-Za-z0-9]{4,20}$/;

type PortalPhase =
  | { kind: "form" }
  | { kind: "submitting" }
  | { kind: "waiting"; reference: string }
  | { kind: "qr"; reference: string; imageBase64: string }
  | { kind: "redirecting"; url: string }
  | { kind: "approved" }
  | { kind: "declined" }
  | { kind: "timeout"; reference: string };

let portalConfigRequest: Promise<WompiPortalConfig> | null = null;

/**
 * Propósito: Carga la config del portal una vez por pestaña (cambiar de medio no la repite).
 */
function loadPortalConfig(): Promise<WompiPortalConfig> {
  portalConfigRequest ??= fetch("/api/payments/wompi/portal")
    .then(async (response) => {
      if (!response.ok) throw new Error("portal");
      return (await response.json()) as WompiPortalConfig;
    })
    .catch((error: unknown) => {
      portalConfigRequest = null;
      throw error;
    });
  /**
   * Output:
   * @returns Promise<WompiPortalConfig> — Compartida entre montajes
   */
  return portalConfigRequest;
}

/**
 * Propósito: Portal de pagos de CanchaYa sobre la API de Wompi. Pide solo lo que necesita
 * cada medio, crea el cobro y sigue el estado hasta que Wompi lo aprueba o rechaza.
 * La tarjeta se tokeniza en el navegador directo con Wompi.
 */
export function WompiPaymentPortal({
  method,
  amountLabel,
  payEndpoint,
  statusEndpoint,
  resumeReference = null,
  onApproved,
}: {
  method: PublicPaymentMethod;
  amountLabel: string;
  /** Ruta BFF que crea el cobro (`/api/reservations/:id/payments/wompi`). */
  payEndpoint: string;
  /** Ruta BFF del estado de una referencia. */
  statusEndpoint: (reference: string) => string;
  /** Cobro de este medio que ya estaba en curso al cargar la página (p. ej. tras recargar). */
  resumeReference?: string | null;
  onApproved: () => void;
}) {
  const { t } = useI18n();
  const [config, setConfig] = useState<WompiPortalConfig | null>(null);
  const [isConfigFailed, setIsConfigFailed] = useState(false);
  const [phase, setPhase] = useState<PortalPhase>({ kind: "form" });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedData, setAcceptedData] = useState(false);
  const pollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    loadPortalConfig()
      .then((loaded) => {
        if (isMounted.current) setConfig(loaded);
      })
      .catch(() => {
        if (isMounted.current) setIsConfigFailed(true);
      });
    return () => {
      isMounted.current = false;
      if (pollTimer.current) clearTimeout(pollTimer.current);
    };
  }, []);

  /**
   * Propósito: Aplica la respuesta del backend: aprobado, rechazado, QR, banco o espera.
   */
  const applyResult = useCallback(
    (result: DirectPaymentResult, attempt: number, canRedirect: boolean) => {
      const status = result.intent.status;
      if (status === "approved") {
        setPhase({ kind: "approved" });
        onApproved();
        return;
      }
      if (status !== "pending") {
        setPhase({ kind: "declined" });
        return;
      }
      const action: WompiNextAction = result.nextAction;
      // Al retomar un cobro no se vuelve a mandar al banco: el jugador ya estuvo allí.
      if (action.type === "redirect" && canRedirect) {
        setPhase({ kind: "redirecting", url: action.url });
        window.location.assign(action.url);
        return;
      }
      if (attempt >= STATUS_POLL_MAX_ATTEMPTS) {
        setPhase({ kind: "timeout", reference: result.intent.reference });
        return;
      }
      setPhase(
        action.type === "qr"
          ? { kind: "qr", reference: result.intent.reference, imageBase64: action.imageBase64 }
          : { kind: "waiting", reference: result.intent.reference },
      );
      pollTimer.current = setTimeout(() => {
        void pollStatus(result.intent.reference, attempt + 1, canRedirect);
      }, STATUS_POLL_INTERVAL_MS);
      /**
       * Output:
       * Side effects — Fase actualizada y, si sigue pendiente, otra consulta programada
       */
    },
    // pollStatus se declara abajo y solo depende de statusEndpoint.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onApproved, statusEndpoint],
  );

  /**
   * Propósito: Consulta el estado en el backend (que a su vez pregunta a Wompi).
   */
  async function pollStatus(reference: string, attempt: number, canRedirect: boolean) {
    if (!isMounted.current) return;
    try {
      const response = await fetch(statusEndpoint(reference), { cache: "no-store" });
      if (!response.ok) throw new Error("status");
      const result = (await response.json()) as DirectPaymentResult;
      if (isMounted.current) applyResult(result, attempt, canRedirect);
    } catch {
      if (!isMounted.current) return;
      if (attempt >= STATUS_POLL_MAX_ATTEMPTS) {
        setPhase({ kind: "timeout", reference });
        return;
      }
      pollTimer.current = setTimeout(() => {
        void pollStatus(reference, attempt + 1, canRedirect);
      }, STATUS_POLL_INTERVAL_MS);
    }
    /**
     * Output:
     * Side effects — Estado aplicado o reintento programado
     */
  }

  // Retoma un cobro que seguía en curso al cargar la página (recarga o vuelta del banco).
  useEffect(() => {
    if (!resumeReference) return;
    let isCancelled = false;
    fetch(statusEndpoint(resumeReference), { cache: "no-store" })
      .then(async (response) => (response.ok ? ((await response.json()) as DirectPaymentResult) : null))
      .then((result) => {
        // Sin transacción en Wompi no hay nada que esperar: se deja el formulario.
        if (isCancelled || !isMounted.current || !result?.transactionId) return;
        if (result.intent.status === "pending" || result.intent.status === "approved") {
          applyResult(result, 0, false);
        }
      })
      .catch(() => undefined);
    return () => {
      isCancelled = true;
    };
    // Solo al montar: la referencia inicial no cambia durante la vida del componente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Propósito: Envía la tarjeta directo a Wompi y devuelve el token (nunca pasa por CanchaYa).
   */
  async function tokenizeCard(
    portal: WompiPortalConfig,
    card: { number: string; cvc: string; month: string; year: string; holder: string },
  ): Promise<string | null> {
    if (!isWompiTokenizationUrl(portal.cardTokenizationUrl)) return null;
    try {
      const response = await fetch(portal.cardTokenizationUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${portal.publicKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          number: card.number,
          cvc: card.cvc,
          exp_month: card.month,
          exp_year: card.year,
          card_holder: card.holder,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        data?: { id?: unknown };
      } | null;
      const token = payload?.data?.id;
      /**
       * Output:
       * @returns string | null — Token `tok_…` o null si Wompi lo rechazó
       */
      return response.ok && typeof token === "string" && token.startsWith("tok_") ? token : null;
    } catch {
      return null;
    }
  }

  /**
   * Propósito: Valida el formulario del medio, arma el cuerpo y crea el cobro.
   */
  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!config) return;
    setError(null);
    if (!acceptedTerms || !acceptedData) {
      setError(t("paymentPortal.mustAccept"));
      return;
    }
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const errors: Record<string, string> = {};
    const body: Record<string, unknown> = { methodId: method.methodId, acceptTerms: true };

    if (method.code === "nequi") {
      const phone = normalizeColombianMobile(read("phone"));
      if (!COLOMBIAN_MOBILE_PATTERN.test(phone)) errors.phone = t("paymentPortal.invalidPhone");
      body.phoneNumber = phone;
    }

    if (method.code === "pse") {
      const phone = normalizeColombianMobile(read("phone"));
      const legalId = read("legalId").replace(/[\s.-]/g, "");
      if (!read("bank")) errors.bank = t("paymentPortal.pseChooseBank");
      if (!LEGAL_ID_PATTERN.test(legalId)) errors.legalId = t("paymentPortal.invalidIdNumber");
      if (read("fullName").length < 3) errors.fullName = t("paymentPortal.invalidHolder");
      if (!COLOMBIAN_MOBILE_PATTERN.test(phone)) errors.phone = t("paymentPortal.invalidPhone");
      Object.assign(body, {
        pseBankCode: read("bank"),
        personType: read("personType") === "juridica" ? "juridica" : "natural",
        legalIdType: read("legalIdType"),
        legalId,
        fullName: read("fullName"),
        phoneNumber: phone,
      });
    }

    let card: { number: string; cvc: string; month: string; year: string; holder: string } | null =
      null;
    if (method.code === "card") {
      const number = read("cardNumber").replace(/\D/g, "");
      const expiry = parseCardExpiry(read("cardExpiry"));
      const cvc = read("cardCvc");
      const holder = read("cardHolder");
      if (!isValidCardNumber(number)) errors.cardNumber = t("paymentPortal.invalidCard");
      if (!expiry) errors.cardExpiry = t("paymentPortal.invalidExpiry");
      if (!/^\d{3,4}$/.test(cvc)) errors.cardCvc = t("paymentPortal.invalidCvc");
      if (holder.length < 3) errors.cardHolder = t("paymentPortal.invalidHolder");
      if (expiry) card = { number, cvc, month: expiry.month, year: expiry.year, holder };
      body.installments = Number(read("installments") || "1");
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setPhase({ kind: "submitting" });
    if (method.code === "card" && card) {
      const token = await tokenizeCard(config, card);
      if (!token) {
        setError(t("paymentPortal.cardRejected"));
        setPhase({ kind: "form" });
        return;
      }
      body.cardToken = token;
    }

    try {
      const response = await fetch(payEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => ({}))) as DirectPaymentResult & {
        message?: string;
      };
      if (!response.ok || !payload.intent) {
        setError(payload.message ?? t("paymentPortal.payError"));
        setPhase({ kind: "form" });
        return;
      }
      applyResult(payload, 0, true);
    } catch {
      setError(t("paymentPortal.payError"));
      setPhase({ kind: "form" });
    }
    /**
     * Output:
     * Side effects — Cobro creado y seguimiento iniciado, o error en pantalla
     */
  }

  if (isConfigFailed) {
    return <Alert>{t("paymentPortal.unavailable")}</Alert>;
  }
  if (!config) {
    return <Spinner label={t("paymentPortal.loading")} />;
  }

  if (phase.kind === "approved") {
    return <Alert tone="info">{t("paymentPortal.approved")}</Alert>;
  }

  if (phase.kind === "redirecting") {
    /**
     * Output:
     * @returns JSX.Element — Aviso mientras sale al banco (con enlace por si el navegador lo frena)
     */
    return (
      <div className="space-y-3 rounded-[24px] border border-lime/25 bg-lime/8 p-5">
        <Spinner label={t("paymentPortal.redirecting")} />
        <a href={phase.url} rel="noopener noreferrer" className="text-sm text-lime underline">
          {t("paymentPortal.openBank")}
        </a>
      </div>
    );
  }

  if (phase.kind === "waiting" || phase.kind === "qr") {
    /**
     * Output:
     * @returns JSX.Element — Esperando la aprobación (Nequi, tarjeta) o QR para escanear
     */
    return (
      <div className="space-y-4 rounded-[24px] border border-lime/25 bg-lime/8 p-5" aria-live="polite">
        {phase.kind === "qr" ? (
          <div className="flex flex-col items-center gap-3">
            <p className="text-sm text-bone">{t("paymentPortal.scanQr")}</p>
            {/* eslint-disable-next-line @next/next/no-img-element -- data: URI generada por Wompi */}
            <img
              src={`data:${qrImageMimeType(phase.imageBase64)};base64,${phase.imageBase64}`}
              alt={t("paymentPortal.qrAlt")}
              className="size-56 rounded-2xl bg-white p-3"
            />
          </div>
        ) : null}
        <Spinner
          label={
            method.code === "nequi"
              ? t("paymentPortal.waitingNequi")
              : method.code === "card"
                ? t("paymentPortal.waitingCard")
                : t("paymentPortal.waitingGeneric")
          }
        />
      </div>
    );
  }

  if (phase.kind === "timeout") {
    /**
     * Output:
     * @returns JSX.Element — Sin confirmación todavía, con opción de volver a consultar
     */
    return (
      <div className="space-y-3">
        <Alert tone="info">{t("paymentPortal.timeout")}</Alert>
        <Button
          variant="secondary"
          onClick={() => {
            setPhase({ kind: "waiting", reference: phase.reference });
            void pollStatus(phase.reference, 0, false);
          }}
        >
          {t("paymentPortal.checkAgain")}
        </Button>
      </div>
    );
  }

  const isSubmitting = phase.kind === "submitting";

  /**
   * Output:
   * @returns JSX.Element — Formulario del medio elegido
   */
  return (
    <form className="space-y-5 rounded-[24px] border border-white/10 bg-ink/30 p-5" onSubmit={handleSubmit} noValidate>
      {phase.kind === "declined" ? <Alert>{t("paymentPortal.declined")}</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}
      {config.environment === "test" ? (
        <p className="text-xs uppercase tracking-[0.18em] text-lime">{t("paymentPortal.testMode")}</p>
      ) : null}

      {method.code === "nequi" ? (
        <TextField
          name="phone"
          label={t("paymentPortal.nequiPhone")}
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder="300 123 4567"
          error={fieldErrors.phone}
          required
        />
      ) : null}

      {method.code === "card" ? (
        <div className="space-y-4">
          <TextField
            name="cardNumber"
            label={t("paymentPortal.cardNumber")}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4242 4242 4242 4242"
            maxLength={23}
            error={fieldErrors.cardNumber}
            required
          />
          <TextField
            name="cardHolder"
            label={t("paymentPortal.cardHolder")}
            autoComplete="cc-name"
            maxLength={80}
            error={fieldErrors.cardHolder}
            required
          />
          <div className="grid grid-cols-3 gap-3">
            <TextField
              name="cardExpiry"
              label={t("paymentPortal.cardExpiry")}
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="08/29"
              maxLength={7}
              error={fieldErrors.cardExpiry}
              required
            />
            <TextField
              name="cardCvc"
              label={t("paymentPortal.cardCvc")}
              inputMode="numeric"
              autoComplete="cc-csc"
              maxLength={4}
              type="password"
              error={fieldErrors.cardCvc}
              required
            />
            <SelectField name="installments" label={t("paymentPortal.installments")} defaultValue="1">
              {[1, 2, 3, 6, 12, 24, 36].map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </SelectField>
          </div>
          <p className="text-xs text-mist">{t("paymentPortal.cardSecure")}</p>
        </div>
      ) : null}

      {method.code === "pse" ? (
        config.pseBanks.length === 0 ? (
          <Alert tone="info">{t("paymentPortal.pseNoBanks")}</Alert>
        ) : (
          <div className="space-y-4">
            <SelectField name="bank" label={t("paymentPortal.pseBank")} defaultValue="" error={fieldErrors.bank}>
              <option value="" disabled>
                {t("paymentPortal.pseChooseBank")}
              </option>
              {config.pseBanks.map((bank) => (
                <option key={bank.code} value={bank.code}>
                  {bank.name}
                </option>
              ))}
            </SelectField>
            <div className="grid gap-3 sm:grid-cols-2">
              <SelectField name="personType" label={t("paymentPortal.psePersonType")} defaultValue="natural">
                <option value="natural">{t("paymentPortal.personNatural")}</option>
                <option value="juridica">{t("paymentPortal.personJuridica")}</option>
              </SelectField>
              <SelectField name="legalIdType" label={t("paymentPortal.pseIdType")} defaultValue="CC">
                {PSE_LEGAL_ID_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </SelectField>
            </div>
            <TextField
              name="legalId"
              label={t("paymentPortal.pseIdNumber")}
              inputMode="numeric"
              maxLength={24}
              error={fieldErrors.legalId}
              required
            />
            <TextField
              name="fullName"
              label={t("paymentPortal.pseFullName")}
              autoComplete="name"
              maxLength={80}
              error={fieldErrors.fullName}
              required
            />
            <TextField
              name="phone"
              label={t("paymentPortal.psePhone")}
              inputMode="numeric"
              autoComplete="tel-national"
              error={fieldErrors.phone}
              required
            />
          </div>
        )
      ) : null}

      {method.code === "bancolombia_transfer" ? (
        <p className="text-sm text-mist">{t("paymentPortal.bancolombiaHint")}</p>
      ) : null}
      {method.code === "bancolombia_qr" ? (
        <p className="text-sm text-mist">{t("paymentPortal.qrHint")}</p>
      ) : null}

      <div className="space-y-2 text-sm text-mist">
        <AcceptanceCheckbox
          checked={acceptedTerms}
          onChange={setAcceptedTerms}
          label={t("paymentPortal.acceptTerms")}
          href={config.termsUrl}
          readLabel={t("paymentPortal.read")}
        />
        <AcceptanceCheckbox
          checked={acceptedData}
          onChange={setAcceptedData}
          label={t("paymentPortal.acceptData")}
          href={config.personalDataUrl}
          readLabel={t("paymentPortal.read")}
        />
      </div>

      <Button
        type="submit"
        className="w-full"
        isLoading={isSubmitting}
        disabled={isSubmitting || (method.code === "pse" && config.pseBanks.length === 0)}
      >
        {phase.kind === "declined"
          ? t("paymentPortal.retry")
          : t("paymentPortal.payButton", { amount: amountLabel })}
      </Button>
      <p className="text-center text-xs text-mist/70">{t("paymentPortal.securedBy")}</p>
    </form>
  );
}

/**
 * Propósito: Casilla de aceptación de un contrato de Wompi con enlace al PDF.
 */
function AcceptanceCheckbox({
  checked,
  onChange,
  label,
  href,
  readLabel,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  href: string;
  readLabel: string;
}) {
  /**
   * Output:
   * @returns JSX.Element — Checkbox accesible
   */
  return (
    <label className="flex items-start gap-3">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-1 size-4 accent-lime"
      />
      <span>
        {label}{" "}
        <a href={href} target="_blank" rel="noopener noreferrer" className="text-lime underline">
          {readLabel}
        </a>
      </span>
    </label>
  );
}

/**
 * Propósito: Select con el mismo estilo que TextField.
 */
function SelectField({
  name,
  label,
  defaultValue,
  error,
  children,
}: {
  name: string;
  label: string;
  defaultValue?: string;
  error?: string;
  children: React.ReactNode;
}) {
  /**
   * Output:
   * @returns JSX.Element — Campo select con label
   */
  return (
    <label className="block space-y-1.5" htmlFor={`portal-${name}`}>
      <span className="text-sm font-medium text-mist">{label}</span>
      <select
        id={`portal-${name}`}
        name={name}
        defaultValue={defaultValue}
        className={`w-full rounded-2xl border bg-ink/40 px-4 py-3 text-bone outline-none transition focus:border-lime/70 ${
          error ? "border-danger/70" : "border-white/10"
        }`}
      >
        {children}
      </select>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </label>
  );
}
