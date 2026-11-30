import { clearSession } from "@/core/auth/session";
import { NextResponse } from "next/server";
import { publicOrigin } from "@/shared/lib/url";

/**
 * Propósito: Destino cuando una página detecta que el backend revocó la sesión: borra la
 * cookie (las páginas no pueden) y lleva al login con el motivo.
 */
export async function GET(request: Request) {
  // Origen público: tras el proxy, request.url trae la dirección interna (localhost:3001)
  const origin = publicOrigin(new URL(request.url).origin);
  if (!isSameOriginNavigation(request, origin)) {
    /**
     * Output:
     * @returns NextResponse — Un enlace o <img> de otro sitio no puede cerrar la sesión
     */
    return NextResponse.redirect(new URL("/", origin));
  }
  await clearSession();
  /**
   * Output:
   * @returns NextResponse — Redirect a /login?motivo=sesion
   */
  return NextResponse.redirect(new URL("/login?motivo=sesion", origin));
}

/**
 * Propósito: Solo una navegación propia (redirect de una página nuestra) puede llegar aquí.
 * Con `Sec-Fetch-Site` se decide por él; en navegadores que no lo envían, el `Referer`
 * debe ser del mismo origen (una `<img>` o un enlace de otro sitio lo traen distinto).
 */
function isSameOriginNavigation(request: Request, origin: string): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite) {
    return fetchSite === "same-origin" || fetchSite === "none";
  }
  const referer = request.headers.get("referer");
  if (!referer) {
    return false;
  }
  try {
    /**
     * Output:
     * @returns boolean — True si el Referer es de este mismo origen
     */
    const refererOrigin = new URL(referer).origin;
    return refererOrigin === origin || refererOrigin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
