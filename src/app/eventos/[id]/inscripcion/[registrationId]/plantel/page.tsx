import { AppError } from "@/core/errors/app-error";
import { requireSession } from "@/core/auth/session";
import { getTranslator } from "@/core/i18n/get-locale";
import { getRoster } from "@/data/match-sheet.repository";
import { RosterEditor } from "@/features/events/roster-editor";
import { PageHeader } from "@/shared/ui/page-header";
import Link from "next/link";
import { notFound } from "next/navigation";

/**
 * Propósito: Plantel de un equipo inscrito, para su capitán o el organizador.
 */
export default async function RosterPage({
  params,
}: {
  params: Promise<{ id: string; registrationId: string }>;
}) {
  const [{ t }, , rawParams] = await Promise.all([getTranslator(), requireSession(), params]);
  const registrationId = Number(rawParams.registrationId);
  if (!Number.isInteger(registrationId) || registrationId <= 0) {
    notFound();
  }
  const roster = await getRoster(registrationId).catch((error: unknown) => {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  });
  /**
   * Output:
   * @returns JSX.Element — Formulario del plantel
   */
  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-6 sm:py-12 sm:px-6">
      <Link href={`/eventos/${roster.event.eventId}`} className="text-sm text-mist hover:text-bone">
        ← {t("sheets.rosterBack")}
      </Link>
      <PageHeader
        kicker={roster.event.name}
        title={t("sheets.rosterTitle", { team: roster.registration.teamName })}
      />
      <RosterEditor roster={roster} />
    </div>
  );
}
