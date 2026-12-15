import { requireOrganizerPage } from "@/application/organizer-access";
import { getTranslator } from "@/core/i18n/get-locale";
import { listManagedEvents } from "@/data/event.repository";
import { EventAdminList } from "@/features/events/event-admin-list";
import { EmptyState } from "@/shared/ui/empty-state";
import { PageHeader } from "@/shared/ui/page-header";
import type { Metadata } from "next";
import Link from "next/link";

/**
 * Propósito: Título de la sección del creador.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  return { title: t("roles.myTournamentsTitle") };
}

/**
 * Propósito: Torneos que la persona organiza como creador, en cualquier sede.
 */
export default async function MyTournamentsPage() {
  const session = await requireOrganizerPage();
  const [{ t }, managed] = await Promise.all([getTranslator(), listManagedEvents()]);
  const events = managed.filter((event) => event.organizerId === session.id);
  const newLink = (className: string) => (
    <Link href="/mis-torneos/nuevo" className={className}>
      {t("roles.newTournament")}
    </Link>
  );
  /**
   * Output:
   * @returns JSX.Element — Lista o invitación a crear el primero
   */
  return (
    <div className="mx-auto max-w-6xl space-y-6 sm:space-y-8 px-4 py-6 sm:py-12 sm:px-6">
      <PageHeader
        kicker={t("events.kicker")}
        title={t("roles.myTournamentsTitle")}
        description={t("roles.myTournamentsDescription")}
        action={newLink("rounded-full bg-lime px-4 py-2 text-sm font-semibold text-ink transition hover:bg-flare")}
      />
      {events.length === 0 ? (
        <EmptyState
          title={t("roles.myTournamentsEmptyTitle")}
          description={t("roles.myTournamentsEmptyDescription")}
          action={newLink("text-lime hover:underline")}
        />
      ) : (
        <EventAdminList events={events} basePath="/mis-torneos" />
      )}
    </div>
  );
}
