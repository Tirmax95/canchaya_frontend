import type { MetadataRoute } from "next";

/**
 * Propósito: Manifest web para instalar CanchaYa desde el navegador ("Añadir a pantalla de
 * inicio"): abre sin barra del navegador, con el color de la marca y los íconos de `icon.tsx`.
 */
export default function manifest(): MetadataRoute.Manifest {
  /**
   * Output:
   * @returns Manifest — Servido en `/manifest.webmanifest` y enlazado en el `<head>`
   */
  return {
    name: "CanchaYa",
    short_name: "CanchaYa",
    description: "Reserva canchas, arma partidos y sigue tus torneos.",
    lang: "es",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#08110c",
    theme_color: "#08110c",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
