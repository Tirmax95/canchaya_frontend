/**
 * Propósito: Isotipo de CanchaYa (cancha estilizada sobre lima) para generar íconos PNG con
 * `ImageResponse`. `inset` reserva margen para los íconos "maskable" de Android y `rounded`
 * se apaga donde el sistema recorta solo (iOS, maskable).
 */
export function BrandIcon({
  size,
  inset = 0,
  rounded = true,
}: {
  size: number;
  inset?: number;
  rounded?: boolean;
}) {
  const glyph = Math.round((size - inset * 2) * 0.56);
  /**
   * Output:
   * @returns JSX.Element — Cuadro lima con el trazo de la cancha en `ink`
   */
  return (
    <div
      style={{
        width: size,
        height: size,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#d6f26a",
        borderRadius: rounded ? Math.round(size * 0.22) : 0,
      }}
    >
      <svg
        width={glyph}
        height={glyph}
        viewBox="0 0 24 24"
        fill="none"
        stroke="#08110c"
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="3" y="5" width="18" height="14" rx="2.5" />
        <path d="M12 5v14" />
        <circle cx="12" cy="12" r="2.6" />
      </svg>
    </div>
  );
}
