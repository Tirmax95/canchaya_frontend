import "server-only";
import { isOrganizer } from "@/core/auth/roles";
import { requireSession } from "@/core/auth/session";
import { getEventDetail } from "@/data/event.repository";
import type { EventDetail } from "@/domain/events";
import type { SessionUser } from "@/domain/user";
import { notFound, redirect } from "next/navigation";

/**
 * Propósito: Guard de "Mis torneos": sin el rol de creador, al perfil para activarlo.
 */
export async function requireOrganizerPage(): Promise<SessionUser> {
  const session = await requireSession();
  if (!isOrganizer(session)) {
    /**
     * Output:
     * @throws NEXT_REDIRECT — Al perfil, donde se activa el rol
     */
    redirect("/perfil");
  }
  /**
   * Output:
   * @returns SessionUser — Creador de torneos
   */
  return session;
}

/**
 * Propósito: Torneo propio del creador; 404 si no existe o es de otra persona.
 */
export async function requireOwnTournament(rawId: string): Promise<EventDetail> {
  const session = await requireOrganizerPage();
  const eventId = Number(rawId);
  const detail =
    Number.isInteger(eventId) && eventId > 0 ? await getEventDetail(eventId).catch(() => null) : null;
  if (!detail?.viewer.canManage || detail.event.organizerId !== session.id) {
    notFound();
  }
  /**
   * Output:
   * @returns EventDetail — Torneo del creador
   */
  return detail;
}
