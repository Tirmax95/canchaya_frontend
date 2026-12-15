import { requireOwnTournament } from "@/application/organizer-access";
import { getTranslator } from "@/core/i18n/get-locale";
import { EventAdminPanel } from "@/features/events/event-admin-panel";
import { PageHeader } from "@/shared/ui/page-header";
import Link from "next/link";

/**
 * Propósito: Panel del torneo para su creador.
 */
export default async function MyTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ t }, detail] = await Promise.all([getTranslator(), requireOwnTournament((await params).id)]);
  /**
   * Output:
   * @returns JSX.Element — Panel del torneo
   */
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-12 sm:px-6">
      <Link href="/mis-torneos" className="text-sm text-mist hover:text-bone">
        ← {t("nav.myTournaments")}
      </Link>
      <PageHeader kicker={t("events.kicker")} title={detail.event.name} />
      <EventAdminPanel detail={detail} basePath="/mis-torneos" />
    </div>
  );
}
