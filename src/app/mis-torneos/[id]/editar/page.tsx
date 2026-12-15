import { requireOwnTournament } from "@/application/organizer-access";
import { getTranslator } from "@/core/i18n/get-locale";
import { listEstablishments } from "@/data/establishment.repository";
import { EventForm } from "@/features/events/event-form";
import { PageHeader } from "@/shared/ui/page-header";

/**
 * Propósito: Edición de un torneo propio. Cambiar sede o fechas vuelve a pedir aprobación.
 */
export default async function EditMyTournamentPage({ params }: { params: Promise<{ id: string }> }) {
  const detail = await requireOwnTournament((await params).id);
  const [{ t }, establishments] = await Promise.all([getTranslator(), listEstablishments()]);
  const { establishmentId, establishmentName } = detail.event;
  const venues = establishments.map((venue) => ({
    establishmentId: venue.establishmentId,
    name: venue.address ? `${venue.name} · ${venue.address}` : venue.name,
  }));
  // Si la sede dejó de ser pública, el formulario no debe cambiarla por otra en silencio.
  if (!venues.some((venue) => venue.establishmentId === establishmentId)) {
    venues.unshift({ establishmentId, name: establishmentName });
  }
  /**
   * Output:
   * @returns JSX.Element — Formulario de edición
   */
  return (
    <div className="mx-auto max-w-4xl space-y-6 sm:space-y-8 px-4 py-6 sm:py-12 sm:px-6">
      <PageHeader kicker={t("events.adminEdit")} title={detail.event.name} />
      <EventForm venues={venues} event={detail.event} basePath="/mis-torneos" />
    </div>
  );
}
