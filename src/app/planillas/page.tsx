import { requireSession } from "@/core/auth/session";
import { getTranslator } from "@/core/i18n/get-locale";
import { listScorekeepingAssignments } from "@/data/match-sheet.repository";
import { formatEventDateTime } from "@/features/events/event-format";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";
import type { Metadata } from "next";
import Link from "next/link";

/**
 * Propósito: Título de la sección del planillero.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("sheets.title") };
}

/**
 * Propósito: Partidos asignados al correo de la persona como planillero.
 */
export default async function SheetsPage() {
  await requireSession();
  const [{ t, intlLocale }, assignments] = await Promise.all([getTranslator(), listScorekeepingAssignments()]);
  /**
   * Output:
   * @returns JSX.Element — Pendientes primero
   */
  return (
    <div className="mx-auto max-w-2xl space-y-6 sm:space-y-8 px-4 py-6 sm:py-12 sm:px-6">
      <PageHeader kicker={t("events.kicker")} title={t("sheets.title")} description={t("sheets.description")} />
      {assignments.length === 0 ? (
        <EmptyState title={t("sheets.emptyTitle")} description={t("sheets.emptyDescription")} />
      ) : (
        <ul className="space-y-3">
          {assignments.map((item) => (
            <li key={item.matchId}>
              <Link
                href={`/planillas/${item.eventId}/${item.matchId}`}
                className="block space-y-2 rounded-2xl border border-white/8 bg-pitch p-4 transition hover:border-lime/40"
              >
                <span className="flex items-center justify-between gap-3 text-xs text-mist">
                  <span className="truncate">{item.eventName}</span>
                  <span className={item.isClosed ? "shrink-0 text-mist" : "shrink-0 text-lime"}>
                    {t(item.isClosed ? "sheets.closed" : "sheets.pending")}
                  </span>
                </span>
                <span className="block font-semibold text-bone">
                  {item.homeTeamName ?? t("events.toBeDefined")} {t("events.vs")}{" "}
                  {item.awayTeamName ?? t("events.toBeDefined")}
                </span>
                <span className="block text-xs text-mist">
                  {item.startsAt ? formatEventDateTime(item.startsAt, intlLocale) : t("events.notScheduled")}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
