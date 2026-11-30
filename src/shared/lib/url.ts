import { isUploadedCoverPath } from "@/domain/events";

/**
 * Propósito: Valida que una URL de imagen sea http(s) absoluta. Evita javascript: y data:.
 */
export function isSafeHttpUrl(value: string | undefined | null): boolean {
  if (!value) {
    /**
     * Output:
     * @returns boolean — False si está vacía
     */
    return false;
  }

  try {
    const url = new URL(value);
    /**
     * Output:
     * @returns boolean — True solo para http/https
     */
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

const INTERNAL_BASE = "http://internal.invalid";

/**
 * Propósito: Acepta solo rutas internas para redirecciones post-login. Evita open redirect
 * con `//evil.com`, `https://...`, `/\\evil.com` y `/%09/evil.com` (los navegadores borran
 * tabs y saltos de línea antes de resolver la URL).
 */
export function toSafeInternalPath(value: string | string[] | undefined | null): string | null {
  const candidate = Array.isArray(value) ? value[0] : value;
  if (
    !candidate ||
    candidate.length > 2048 ||
    !candidate.startsWith("/") ||
    /[\u0000-\u001F\u007F\\]/.test(candidate)
  ) {
    /**
     * Output:
     * @returns null — Vacío, demasiado largo o con caracteres que cambian el destino
     */
    return null;
  }
  let url: URL;
  try {
    url = new URL(candidate, INTERNAL_BASE);
  } catch {
    return null;
  }
  if (url.origin !== INTERNAL_BASE) {
    /**
     * Output:
     * @returns null — La ruta resolvía a otro origen
     */
    return null;
  }
  /**
   * Output:
   * @returns string — Ruta interna normalizada
   */
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Propósito: True si la imagen es http(s) o una portada subida/generada en CanchaYa.
 */
export function isSafeImageSrc(value: string | undefined | null): boolean {
  /**
   * Output:
   * @returns boolean — Imagen segura para pintar
   */
  return isSafeHttpUrl(value) || (typeof value === "string" && isUploadedCoverPath(value));
}

/**
 * Propósito: Origen público de la web para armar redirecciones absolutas. Detrás de un proxy
 * (Nginx + Next `standalone`) la URL del request trae la dirección interna (localhost:3001),
 * así que manda `NEXT_PUBLIC_APP_URL`; sin ella (desarrollo) se usa el origen del request.
 */
export function publicOrigin(
  requestOrigin: string,
  configuredUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL,
): string {
  if (configuredUrl && isSafeHttpUrl(configuredUrl)) {
    /**
     * Output:
     * @returns string — Origen configurado (p. ej. https://canchaya.co)
     */
    return new URL(configuredUrl).origin;
  }
  /**
   * Output:
   * @returns string — Origen del request (desarrollo o URL mal configurada)
   */
  return requestOrigin;
}
