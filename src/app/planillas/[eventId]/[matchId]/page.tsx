import { AppError } from "@/core/errors/app-error";
import { requireSession } from "@/core/auth/session";
import { getTranslator } from "@/core/i18n/get-locale";
import { getMatchSheet } from "@/data/match-sheet.repository";
import type { MatchSheet } from "@/domain/match-sheet";
import { SheetEditor } from "@/features/events/sheet-editor";
import { Alert } from "@/shared/ui/alert";
import { PageHeader } from "@/shared/ui/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";

/**
 * Propósito: Planilla de un partido, para su planillero o quien administra el torneo.
 */
export default async function MatchSheetPage({
  params,
}: {
  params: Promise<{ eventId: string; matchId: string }>;
}) {
  const [{ t }, session, rawParams] = await Promise.all([getTranslator(), requireSession(), params]);
  const eventId = Number(rawParams.eventId);
  const matchId = Number(rawParams.matchId);
  if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(matchId) || matchId <= 0) {
    notFound();
  }
  let sheet: MatchSheet | null = null;
  let notice: string | null = null;
  try {
    sheet = await getMatchSheet(eventId, matchId);
  } catch (error) {
    if (!(error instanceof AppError) || error.status !== 409) {
      if (error instanceof AppError && error.status === 404) notFound();
      throw error;
    }
    // El partido existe pero la llave todavía no definió sus equipos.
    notice = error.message;
  }
  /**
   * Output:
   * @returns JSX.Element — Planilla
   */
  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:py-12 sm:px-6">
      <Link href="/planillas" className="text-sm text-mist hover:text-bone">
        ← {t("sheets.back")}
      </Link>
      <PageHeader kicker={sheet?.event.name ?? t("events.kicker")} title={t("sheets.sheetTitle")} />
      {sheet ? <SheetEditor initial={sheet} userId={session.id} /> : <Alert tone="info">{notice}</Alert>}
    </div>
  );
}
