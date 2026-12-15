import { requestAuthedBackend } from "@/core/http/backend-client";
import type {
  MatchSheet,
  PlayerStats,
  ScorekeepingAssignment,
  TeamRoster,
} from "@/domain/match-sheet";
import type { SaveRosterInput, SaveSheetInput } from "@/domain/schemas";

/**
 * Propósito: Plantel de un equipo inscrito, con documentos (capitán u organizador).
 */
export async function getRoster(registrationId: number): Promise<TeamRoster> {
  /**
   * Output:
   * @returns TeamRoster — Jugadores e integrantes sugeridos
   */
  return requestAuthedBackend<TeamRoster>({ path: `/events/registrations/${registrationId}/roster` });
}

/**
 * Propósito: Reemplaza el plantel.
 */
export async function saveRoster(registrationId: number, input: SaveRosterInput): Promise<TeamRoster> {
  /**
   * Output:
   * @returns TeamRoster — Plantel guardado
   */
  return requestAuthedBackend<TeamRoster>({
    path: `/events/registrations/${registrationId}/roster`,
    method: "PUT",
    body: input,
  });
}

/**
 * Propósito: Partidos que debo planillar.
 */
export async function listScorekeepingAssignments(): Promise<ScorekeepingAssignment[]> {
  const payload = await requestAuthedBackend<{ assignments?: ScorekeepingAssignment[] }>({
    path: "/events/scorekeeping/mine",
  });
  /**
   * Output:
   * @returns ScorekeepingAssignment[] — Pendientes primero
   */
  return payload.assignments ?? [];
}

/**
 * Propósito: Asigna o quita el planillero de un partido.
 */
export async function assignScorekeeper(
  eventId: number,
  matchId: number,
  email: string | null,
): Promise<void> {
  await requestAuthedBackend({
    path: `/events/${eventId}/matches/${matchId}/scorekeeper`,
    method: "PUT",
    body: { email },
  });
  /**
   * Output:
   * Side effects — Planillero actualizado
   */
}

/**
 * Propósito: Planilla del partido.
 */
export async function getMatchSheet(eventId: number, matchId: number): Promise<MatchSheet> {
  /**
   * Output:
   * @returns MatchSheet — Planteles, alineación e incidencias
   */
  return requestAuthedBackend<MatchSheet>({ path: `/events/${eventId}/matches/${matchId}/sheet` });
}

/**
 * Propósito: Guarda la planilla completa.
 */
export async function saveMatchSheet(
  eventId: number,
  matchId: number,
  input: SaveSheetInput,
): Promise<MatchSheet> {
  /**
   * Output:
   * @returns MatchSheet — Planilla guardada con su nueva versión
   */
  return requestAuthedBackend<MatchSheet>({
    path: `/events/${eventId}/matches/${matchId}/sheet`,
    method: "PUT",
    body: input,
  });
}

/**
 * Propósito: Goleadores, tarjetas y suspensiones del torneo.
 */
export async function getEventPlayerStats(eventId: number): Promise<PlayerStats[]> {
  const payload = await requestAuthedBackend<{ players?: PlayerStats[] }>({
    path: `/events/${eventId}/player-stats`,
  });
  /**
   * Output:
   * @returns PlayerStats[] — Jugadores que ya participaron
   */
  return payload.players ?? [];
}
