/**
 * Planilla digital de un partido: alineación, incidencias y el borrador que se guarda en el
 * teléfono mientras no hay señal. El backend vuelve a validar todo y calcula el marcador.
 */
import type { EventStatus, MatchStage } from "@/domain/events";

export const SHEET_INCIDENT_TYPES = [
  "goal",
  "penalty_goal",
  "own_goal",
  "yellow",
  "red",
  "substitution",
] as const;
export type SheetIncidentType = (typeof SHEET_INCIDENT_TYPES)[number];

/** Deben coincidir con `SHEET_LIMITS` del backend. */
export const SHEET_LIMITS = { maxMinute: 150, maxIncidents: 300, maxJersey: 999 } as const;

export interface SheetLineupEntry {
  playerId: number;
  isStarter: boolean;
}

export interface SheetIncident {
  type: SheetIncidentType;
  /** En un cambio, quien sale. */
  playerId: number;
  minute: number;
  playerInId: number | null;
}

export interface SheetContent {
  lineup: SheetLineupEntry[];
  incidents: SheetIncident[];
}

export interface SheetPlayer {
  playerId: number;
  fullName: string;
  jerseyNumber: number;
  documentHint: string;
  isSuspended: boolean;
}

export interface SheetTeam {
  registrationId: number;
  teamName: string;
  players: SheetPlayer[];
}

export interface SheetLogEntry {
  action: "closed" | "corrected" | "reopened";
  userName: string | null;
  homeScore: number | null;
  awayScore: number | null;
  createdAt: string;
}

export interface MatchSheet {
  event: { eventId: number; name: string; status: EventStatus };
  match: {
    matchId: number;
    stage: MatchStage;
    startsAt: string | null;
    homePenalties: number | null;
    awayPenalties: number | null;
  };
  home: SheetTeam;
  away: SheetTeam;
  sheet: SheetContent & { status: "open" | "closed"; version: number };
  canEdit: boolean;
  lockedReason: string | null;
  isManager: boolean;
  /** Solo llega a quien administra el torneo. */
  log?: SheetLogEntry[];
}

export interface ScorekeepingAssignment {
  eventId: number;
  matchId: number;
  eventName: string;
  homeTeamName: string | null;
  awayTeamName: string | null;
  startsAt: string | null;
  isClosed: boolean;
}

export interface RosterPlayer {
  playerId: number;
  userId: number | null;
  fullName: string;
  document: string;
  jerseyNumber: number;
}

export interface TeamRoster {
  event: {
    eventId: number;
    name: string;
    minPlayersPerTeam: number;
    maxPlayersPerTeam: number | null;
  };
  registration: { registrationId: number; teamName: string };
  players: RosterPlayer[];
  teamMembers: Array<{ userId: number; fullName: string }>;
  canEdit: boolean;
}

export interface PlayerStats {
  playerId: number;
  fullName: string;
  jerseyNumber: number;
  registrationId: number;
  teamName: string;
  played: number;
  goals: number;
  yellows: number;
  reds: number;
  pendingSuspension: number;
}

/** Lo que se guarda en el teléfono. Solo ids y minutos: sin nombres ni documentos. */
export interface SheetDraft extends SheetContent {
  /** Versión del servidor sobre la que se está editando. */
  version: number;
  homePenalties: number | null;
  awayPenalties: number | null;
  /** True si ya se pidió cerrar y falta que llegue al servidor. */
  close: boolean;
  /** Envíos sin respuesta: reconocen un guardado propio que sí llegó al servidor. */
  sent: SheetContent[];
}

/**
 * Propósito: Marcador que sale de los goles. Un autogol suma al rival.
 */
export function computeSheetScore(
  incidents: readonly SheetIncident[],
  homePlayerIds: ReadonlySet<number>,
): { home: number; away: number } {
  const score = { home: 0, away: 0 };
  for (const { type, playerId } of incidents) {
    if (type !== "goal" && type !== "penalty_goal" && type !== "own_goal") continue;
    score[homePlayerIds.has(playerId) === (type !== "own_goal") ? "home" : "away"] += 1;
  }
  /**
   * Output:
   * @returns object — Goles de cada equipo
   */
  return score;
}

/**
 * Propósito: Compara por campos (el orden de las claves no importa).
 */
export function isSameSheetContent(left: SheetContent, right: SheetContent): boolean {
  const toKey = ({ lineup, incidents }: SheetContent) =>
    JSON.stringify([
      lineup.map(({ playerId, isStarter }) => [playerId, isStarter]),
      incidents.map(({ type, playerId, minute, playerInId }) => [type, playerId, minute, playerInId]),
    ]);
  /**
   * Output:
   * @returns boolean — Mismo contenido
   */
  return toKey(left) === toKey(right);
}

/**
 * Propósito: Decide qué hacer con el borrador del teléfono frente a lo que tiene el servidor.
 * - `saved`: no hay nada por enviar.
 * - `pending`: el borrador sigue vigente y hay que enviarlo (con la versión devuelta).
 * - `conflict`: otra persona guardó después; hay que preguntar cuál conservar.
 */
export function reconcileDraft(
  draft: SheetDraft,
  server: MatchSheet["sheet"],
): { state: "saved" | "pending" | "conflict"; version: number } {
  const needsClose = draft.close && server.status !== "closed";
  if (isSameSheetContent(draft, server) && !needsClose) {
    return { state: "saved", version: server.version };
  }
  const isOwnSave =
    server.version === draft.version + 1 && draft.sent.some((sent) => isSameSheetContent(sent, server));
  /**
   * Output:
   * @returns object — Estado y versión sobre la que se debe guardar
   */
  return {
    state: server.version === draft.version || isOwnSave ? "pending" : "conflict",
    version: server.version,
  };
}

/**
 * Propósito: Lee un borrador del almacenamiento del navegador sin confiar en su forma.
 */
export function parseSheetDraft(raw: string | null): SheetDraft | null {
  if (!raw) return null;
  try {
    const draft = JSON.parse(raw) as SheetDraft;
    /**
     * Output:
     * @returns SheetDraft | null — Borrador utilizable
     */
    return Number.isInteger(draft.version) && Array.isArray(draft.lineup) && Array.isArray(draft.incidents)
      ? { ...draft, close: draft.close === true, sent: Array.isArray(draft.sent) ? draft.sent : [] }
      : null;
  } catch {
    return null;
  }
}

/**
 * Propósito: Goleadores de mayor a menor; a igual cantidad, quien jugó menos partidos.
 */
export function rankScorers(players: readonly PlayerStats[]): PlayerStats[] {
  /**
   * Output:
   * @returns PlayerStats[] — Solo quienes marcaron
   */
  return players
    .filter((player) => player.goals > 0)
    .sort(
      (left, right) =>
        right.goals - left.goals || left.played - right.played || left.fullName.localeCompare(right.fullName),
    );
}

/**
 * Propósito: Jugadores con tarjetas o suspensión: primero los suspendidos.
 */
export function rankDiscipline(players: readonly PlayerStats[]): PlayerStats[] {
  /**
   * Output:
   * @returns PlayerStats[] — Ordenados por suspensión, rojas y amarillas
   */
  return players
    .filter((player) => player.yellows > 0 || player.reds > 0 || player.pendingSuspension > 0)
    .sort(
      (left, right) =>
        right.pendingSuspension - left.pendingSuspension ||
        right.reds - left.reds ||
        right.yellows - left.yellows ||
        left.fullName.localeCompare(right.fullName),
    );
}
