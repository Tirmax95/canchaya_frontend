import { BrandIcon } from "@/shared/ui/brand-icon";
import { ImageResponse } from "next/og";

/** Íconos del manifest: `/icon/192`, `/icon/512` y `/icon/maskable` (con zona segura). */
const ICONS = {
  "192": { size: 192, inset: 0, rounded: true },
  "512": { size: 512, inset: 0, rounded: true },
  maskable: { size: 512, inset: 64, rounded: false },
} as const;

type IconId = keyof typeof ICONS;

/**
 * Propósito: Declara las variantes para que Next genere una ruta por ícono.
 */
export function generateImageMetadata() {
  /**
   * Output:
   * @returns Metadata de cada PNG
   */
  return (Object.keys(ICONS) as IconId[]).map((id) => ({
    id,
    contentType: "image/png",
    size: { width: ICONS[id].size, height: ICONS[id].size },
  }));
}

/**
 * Propósito: Dibuja el ícono pedido. Un id desconocido cae al de 192 px.
 */
export default async function Icon({ id }: { id: Promise<string> | string }) {
  const resolvedId = await id;
  const icon = ICONS[resolvedId as IconId] ?? ICONS["192"];
  /**
   * Output:
   * @returns ImageResponse — PNG cuadrado
   */
  return new ImageResponse(<BrandIcon size={icon.size} inset={icon.inset} rounded={icon.rounded} />, {
    width: icon.size,
    height: icon.size,
  });
}
