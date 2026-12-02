import { cn } from "@/shared/lib/cn";

const LANDING_ICON_PATHS = {
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm9 16-4-4",
  calendar: "M4 5h16v15H4V5Zm0 5h16M8 3v4m8-4v4m-7 9 2 2 4-4",
  card: "M3 6h18v12H3V6Zm0 4h18M7 15h4",
  userPlus: "M9 4a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6m4-12v6m-3-3h6",
  shield: "M12 3 4 6v6c0 4.5 3.4 8.2 8 9 4.6-.8 8-4.5 8-9V6l-8-3Zm-3 9 2 2 4-4",
  chat: "M4 5h16v11H9l-5 4V5Zm4 5h8m-8 3h5",
  store: "M4 9h16l-1-5H5L4 9Zm0 0v11h16V9M9 20v-6h6v6",
  board: "M4 4h16v16H4V4Zm0 5h16M9 9v11",
  pulse: "M3 12h4l3-7 4 14 3-7h4",
  wallet: "M4 7h15v13H4V7Zm0 0 12-3v3m-1 7h2",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0V4Zm0 2H5v1a3 3 0 0 0 3 3m8-4h3v1a3 3 0 0 1-3 3m-4 3v4m-4 3h8",
  team: "M8 6a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm8 1a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5ZM2 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5m1-5.4c3 .1 7 1.4 7 5.4",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  check: "m5 12 4 4 10-10",
} as const;

export type LandingIconName = keyof typeof LANDING_ICON_PATHS;

/**
 * Propósito: Glifos lineales de la portada (sin hooks: sirven en Server Components).
 */
export function LandingIcon({ name, className }: { name: LandingIconName; className?: string }) {
  /**
   * Output:
   * @returns JSX.Element — SVG decorativo con stroke currentColor
   */
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={cn("size-5 shrink-0", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={LANDING_ICON_PATHS[name]} />
    </svg>
  );
}
