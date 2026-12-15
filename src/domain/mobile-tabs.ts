/**
 * Propósito: Reglas de la barra de pestañas inferior en móvil, igual que la app (Inicio ·
 * secciones principales · Menú). Función pura: recibe los enlaces que el usuario ya puede
 * ver en el menú lateral y elige cuáles van como pestaña; el resto queda en la hoja "Menú".
 */

/** Máximo de pestañas entre "Inicio" y "Menú": seis en total, como la app. */
export const MAX_MOBILE_SECTION_TABS = 4;

/** Panel de la sede: con él, "Inicio" del staff es su dashboard y no la portada pública. */
export const STAFF_HOME_PATH = "/admin";

export const PUBLIC_HOME_PATH = "/";

/**
 * Orden de preferencia. Jugador: Sedes · Eventos · Reservas · Mensajes (Explorar, Torneos,
 * Mis reservas y Mensajes en la app). Staff: primero la agenda y los eventos de su sede.
 */
export const MOBILE_TAB_PREFERENCE: readonly string[] = [
  "/admin/reservas",
  "/establecimientos",
  "/eventos",
  "/admin/eventos",
  "/reservas",
  "/mensajes",
  "/partidos",
  "/retos",
  "/equipos",
];

/** Sección pública que ya tiene su equivalente en el panel: no gasta otra pestaña del staff. */
const PANEL_EQUIVALENT: Partial<Record<string, string>> = {
  "/establecimientos": "/admin/establecimientos",
  "/eventos": "/admin/eventos",
  "/reservas": "/admin/reservas",
};

export interface MobileTabCandidate {
  href: string;
}

/**
 * Propósito: Ruta de la pestaña "Inicio": el dashboard si el menú lo trae, si no la portada.
 */
export function resolveMobileHomeHref(candidates: readonly MobileTabCandidate[]): string {
  /**
   * Output:
   * @returns string — `/admin` para staff con dashboard; `/` para el resto
   */
  return candidates.some((candidate) => candidate.href === STAFF_HOME_PATH)
    ? STAFF_HOME_PATH
    : PUBLIC_HOME_PATH;
}

/**
 * Propósito: Elige las pestañas de sección según `MOBILE_TAB_PREFERENCE`, sin repetir rutas y
 * solo entre los enlaces que el usuario tiene (los módulos del tenant ya vienen filtrados).
 */
export function pickMobileSectionTabs<T extends MobileTabCandidate>(
  candidates: readonly T[],
  max: number = MAX_MOBILE_SECTION_TABS,
): T[] {
  const byHref = new Map<string, T>();
  for (const candidate of candidates) {
    if (!byHref.has(candidate.href)) byHref.set(candidate.href, candidate);
  }
  const picked: T[] = [];
  for (const href of MOBILE_TAB_PREFERENCE) {
    if (picked.length >= max) break;
    const candidate = byHref.get(href);
    const panelHref = PANEL_EQUIVALENT[href];
    if (candidate && !(panelHref && byHref.has(panelHref))) picked.push(candidate);
  }
  /**
   * Output:
   * @returns T[] — Hasta `max` enlaces, en orden de preferencia
   */
  return picked;
}

/**
 * Propósito: True si la pestaña corresponde a la ruta actual. Las rutas raíz (`/`, `/admin`)
 * solo coinciden exactas; el resto también en sus subrutas (`/eventos/123`), pero sin
 * confundir prefijos de otra sección (`/reservas` no activa `/reservasx`).
 */
export function isMobileTabActive(href: string, pathname: string): boolean {
  if (href === PUBLIC_HOME_PATH || href === STAFF_HOME_PATH) {
    /**
     * Output:
     * @returns boolean — Coincidencia exacta para la raíz
     */
    return pathname === href;
  }
  /**
   * Output:
   * @returns boolean — Ruta igual o subruta
   */
  return pathname === href || pathname.startsWith(`${href}/`);
}
