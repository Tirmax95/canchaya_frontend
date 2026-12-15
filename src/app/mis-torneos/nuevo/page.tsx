import { requireOrganizerPage } from "@/application/organizer-access";
import { getTranslator } from "@/core/i18n/get-locale";
import { listEstablishments } from "@/data/establishment.repository";
import { EventForm } from "@/features/events/event-form";
import { PageHeader } from "@/shared/ui/page-header";

/**
 * Propósito: Alta de un torneo en cualquier sede pública; la sede lo aprueba después.
 */
export default async function NewTournamentPage() {
  await requireOrganizerPage();
  const [{ t }, establishments] = await Promise.all([getTranslator(), listEstablishments()]);
  /**
   * Output:
   * @returns JSX.Element — Formulario de alta
   */
  return (
    <div className="mx-auto max-w-4xl space-y-6 sm:space-y-8 px-4 py-6 sm:py-12 sm:px-6">
      <PageHeader kicker={t("roles.myTournamentsTitle")} title={t("roles.newTournament")} />
      <EventForm
        basePath="/mis-torneos"
        venues={establishments.map(({ establishmentId, name, address }) => ({
          establishmentId,
          name: address ? `${name} · ${address}` : name,
        }))}
      />
    </div>
  );
}
