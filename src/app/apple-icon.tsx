import { BrandIcon } from "@/shared/ui/brand-icon";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/**
 * Propósito: Ícono de "Añadir a pantalla de inicio" en iOS. iOS redondea las esquinas solo,
 * así que va sin radio.
 */
export default function AppleIcon() {
  /**
   * Output:
   * @returns ImageResponse — PNG 180×180
   */
  return new ImageResponse(<BrandIcon size={180} rounded={false} />, size);
}
