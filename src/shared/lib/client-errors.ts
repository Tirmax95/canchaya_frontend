/** Esquemas de URL de extensiones (Chrome/Brave/Edge, Firefox, Safari). */
const EXTENSION_URL = /\b(?:chrome|moz|safari-web|ms-browser)-extension:\/\//;
const WEB_URL = /\bhttps?:\/\//;

/**
 * Propósito: True si el error lo lanzó una extensión del navegador y no CanchaYa: el
 * archivo de origen es de una extensión, o el stack solo tiene marcos de extensiones
 * (ninguno http/https). Así no ensucian la bitácora fallos ajenos al sitio.
 */
export function isBrowserExtensionError(input: {
  stack?: string | null;
  filename?: string | null;
}): boolean {
  if (input.filename && EXTENSION_URL.test(input.filename)) {
    /**
     * Output:
     * @returns boolean — True: el script que falló es de una extensión
     */
    return true;
  }
  const stack = input.stack ?? "";
  /**
   * Output:
   * @returns boolean — True si el stack trae extensiones y ningún marco web propio
   */
  return EXTENSION_URL.test(stack) && !WEB_URL.test(stack);
}
