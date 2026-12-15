"use client";

import { useI18n } from "@/core/i18n/provider";
import type { MessageKey } from "@/core/i18n/messages";
import {
  SHEET_INCIDENT_TYPES,
  SHEET_LIMITS,
  computeSheetScore,
  isSameSheetContent,
  parseSheetDraft,
  reconcileDraft,
  type MatchSheet,
  type SheetDraft,
  type SheetIncident,
  type SheetIncidentType,
  type SheetPlayer,
  type SheetTeam,
} from "@/domain/match-sheet";
import { EventTabs } from "@/features/events/event-registration-panel";
import { formatEventDateTime } from "@/features/events/event-format";
import { cn } from "@/shared/lib/cn";
import { Alert } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { useConfirmAction } from "@/shared/ui/confirm-dialog";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type SaveStatus = "saved" | "pending" | "saving" | "offline" | "error" | "conflict";

const AUTOSAVE_DELAY_MS = 1200;
const OFFLINE_RETRY_MS = 15_000;
const MAX_UNCONFIRMED = 20;

export const INCIDENT_KEYS: Record<SheetIncidentType, MessageKey> = {
  goal: "sheets.incident_goal",
  penalty_goal: "sheets.incident_penalty_goal",
  own_goal: "sheets.incident_own_goal",
  yellow: "sheets.incident_yellow",
  red: "sheets.incident_red",
  substitution: "sheets.incident_substitution",
};

const INCIDENT_ICONS: Record<SheetIncidentType, string> = {
  goal: "⚽",
  penalty_goal: "🎯",
  own_goal: "🥅",
  yellow: "🟨",
  red: "🟥",
  substitution: "🔁",
};

/**
 * Propósito: Borrador limpio a partir de lo que tiene el servidor.
 */
function toDraft({ sheet, match }: MatchSheet): SheetDraft {
  /**
   * Output:
   * @returns SheetDraft — Sin cambios pendientes
   */
  return {
    version: sheet.version,
    lineup: sheet.lineup,
    incidents: sheet.incidents,
    homePenalties: match.homePenalties,
    awayPenalties: match.awayPenalties,
    close: false,
    sent: [],
  };
}

/**
 * Propósito: Planilla para llenar en la cancha. Cada cambio queda primero en el teléfono y se
 * envía solo; sin señal se reintenta hasta que llegue. Nunca pisa lo que otra persona guardó.
 */
export function SheetEditor({ initial, userId }: { initial: MatchSheet; userId: number }) {
  const { t, intlLocale } = useI18n();
  const { askConfirmation, confirmationDialog } = useConfirmAction();
  const [server, setServer] = useState(initial);
  const [draft, setDraft] = useState(() => toDraft(initial));
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState<string | null>(null);
  const [isStored, setIsStored] = useState(true);
  const draftRef = useRef(draft);
  const isSending = useRef(false);

  const { event, match, home, away } = server;
  const url = `/api/events/${event.eventId}/matches/${match.matchId}/sheet`;
  // Por cuenta: en un celular compartido nadie recibe el borrador de otra persona.
  const storageKey = `canchaya.sheet.${userId}.${match.matchId}`;
  const isClosed = server.sheet.status === "closed";
  const canEdit = server.canEdit && status !== "conflict";

  const homeIds = useMemo(() => new Set(home.players.map(({ playerId }) => playerId)), [home.players]);
  const score = computeSheetScore(draft.incidents, homeIds);

  /**
   * Propósito: Cambia el borrador y lo guarda en el teléfono.
   */
  const storeDraft = useCallback(
    (next: SheetDraft) => {
      draftRef.current = next;
      setDraft(next);
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(next));
        setIsStored(true);
      } catch {
        setIsStored(false);
      }
    },
    [storageKey],
  );

  /**
   * Propósito: Toma lo del servidor como bueno y borra el borrador.
   */
  const adoptServer = useCallback(
    (next: MatchSheet) => {
      setServer(next);
      draftRef.current = toDraft(next);
      setDraft(draftRef.current);
      setStatus("saved");
      setError(null);
      try {
        window.localStorage.removeItem(storageKey);
      } catch {
        // Sin almacenamiento no hay borrador que borrar.
      }
    },
    [storageKey],
  );

  /**
   * Propósito: Compara el borrador con lo que llegó del servidor y sigue desde ahí.
   */
  const reconcile = useCallback(
    (next: MatchSheet, local: SheetDraft) => {
      const { state, version } = reconcileDraft(local, next.sheet);
      if (state === "saved") {
        adoptServer(next);
        return;
      }
      setServer(next);
      if (state === "conflict" || !next.canEdit) {
        storeDraft(local);
        setStatus("conflict");
        return;
      }
      storeDraft({ ...local, version, sent: [] });
      setStatus("pending");
    },
    [adoptServer, storeDraft],
  );

  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(storageKey);
    } catch {
      setIsStored(false);
    }
    const local = parseSheetDraft(stored);
    if (local) reconcile(initial, local);
    // Solo al abrir la pantalla: después manda el borrador en memoria.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * Propósito: Envía el borrador. Los errores de red o del servidor quedan como "sin conexión"
   * y se reintentan; los de validación se muestran y esperan una corrección.
   */
  const send = useCallback(async () => {
    if (isSending.current) return;
    isSending.current = true;
    const sending = draftRef.current;
    const content = { lineup: sending.lineup, incidents: sending.incidents };
    storeDraft({ ...sending, sent: [...sending.sent, content].slice(-MAX_UNCONFIRMED) });
    setStatus("saving");
    setError(null);
    try {
      const response = await fetch(url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: sending.version,
          lineup: content.lineup.map((entry) => ({ player_id: entry.playerId, is_starter: entry.isStarter })),
          incidents: content.incidents.map((incident) => ({
            type: incident.type,
            player_id: incident.playerId,
            minute: incident.minute,
            player_in_id: incident.playerInId,
          })),
          close: sending.close,
          home_penalties: sending.homePenalties,
          away_penalties: sending.awayPenalties,
        }),
      });
      if (response.ok) {
        const saved = (await response.json()) as MatchSheet;
        const current = draftRef.current;
        if (isSameSheetContent(current, content) && current.close === sending.close) {
          adoptServer(saved);
        } else {
          // Siguió anotando mientras se enviaba: queda pendiente sobre la versión nueva.
          setServer(saved);
          storeDraft({ ...current, version: saved.sheet.version, sent: [] });
          setStatus("pending");
        }
        return;
      }
      if (response.status >= 500 || response.status === 429) {
        setStatus("offline");
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (response.status === 409) {
        const latest = await fetch(url);
        if (latest.ok) {
          const next = (await latest.json()) as MatchSheet;
          if (next.sheet.version !== sending.version) {
            reconcile(next, draftRef.current);
            return;
          }
        }
      }
      storeDraft({ ...draftRef.current, close: false });
      setError(payload.message ?? t("sheets.saveFailed"));
      setStatus("error");
    } catch {
      setStatus("offline");
    } finally {
      isSending.current = false;
    }
    /**
     * Output:
     * Side effects — Planilla guardada, pendiente o en conflicto
     */
  }, [adoptServer, reconcile, storeDraft, t, url]);

  useEffect(() => {
    // Corregir una planilla cerrada cambia el resultado publicado: eso no se envía solo.
    if (status !== "pending" || (isClosed && !draft.close)) return;
    const timer = window.setTimeout(() => void send(), draft.close ? 0 : AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [draft, isClosed, send, status]);

  useEffect(() => {
    if (status !== "offline") return;
    const retry = () => void send();
    const interval = window.setInterval(retry, OFFLINE_RETRY_MS);
    window.addEventListener("online", retry);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", retry);
    };
  }, [send, status]);

  /**
   * Propósito: Aplica un cambio de la persona. Si había pedido cerrar, sigue editando.
   */
  function edit(changes: Partial<Pick<SheetDraft, "lineup" | "incidents">>) {
    storeDraft({ ...draftRef.current, ...changes, close: false });
    if (!isSending.current) setStatus("pending");
  }

  /**
   * Propósito: Pide cerrar (o guardar la corrección) y lo envía.
   */
  function requestClose() {
    storeDraft({ ...draftRef.current, close: true });
    if (!isSending.current) setStatus("pending");
  }

  const needsPenalties = match.stage === "knockout" && score.home === score.away;
  const hasPenalties =
    draft.homePenalties !== null && draft.awayPenalties !== null && draft.homePenalties !== draft.awayPenalties;
  const bothLinedUp =
    draft.lineup.some(({ playerId }) => homeIds.has(playerId)) &&
    draft.lineup.some(({ playerId }) => !homeIds.has(playerId));
  const hasChanges = !isSameSheetContent(draft, server.sheet);

  const statusLabel: Record<SaveStatus, string> = {
    saved: t(isClosed ? "sheets.statusClosed" : "sheets.statusSaved"),
    pending: t(isClosed ? "sheets.statusUnsaved" : "sheets.statusSaving"),
    saving: t("sheets.statusSaving"),
    offline: t(isStored ? "sheets.statusOffline" : "sheets.statusOfflineNoStorage"),
    error: t("sheets.statusError"),
    conflict: t("sheets.statusConflict"),
  };

  const tabs = [
    {
      id: "lineup",
      label: t("sheets.tabLineup"),
      content: (
        <div className="space-y-6">
          <p className="text-sm text-mist">{t("sheets.lineupHint")}</p>
          {[home, away].map((team) => (
            <LineupTeam
              key={team.registrationId}
              team={team}
              draft={draft}
              disabled={!canEdit}
              onChange={(lineup) => edit({ lineup })}
            />
          ))}
        </div>
      ),
    },
    {
      id: "incidents",
      label: `${t("sheets.tabIncidents")} (${draft.incidents.length})`,
      content: (
        <IncidentsTab
          home={home}
          away={away}
          draft={draft}
          disabled={!canEdit}
          onChange={(incidents) => edit({ incidents })}
        />
      ),
    },
    {
      id: "close",
      label: t(isClosed ? "sheets.tabResult" : "sheets.tabClose"),
      content: (
        <div className="space-y-4 rounded-2xl border border-white/8 bg-pitch p-4 sm:p-5">
          <p className="text-sm text-mist">{t(isClosed ? "sheets.closedHint" : "sheets.closeHint")}</p>
          {needsPenalties ? (
            <fieldset className="space-y-2" disabled={!canEdit}>
              <legend className="text-sm text-bone">{t("sheets.penaltiesHint")}</legend>
              <div className="flex items-center gap-3">
                {(
                  [
                    ["homePenalties", home.teamName],
                    ["awayPenalties", away.teamName],
                  ] as const
                ).map(([key, teamName]) => (
                  <label key={key} className="min-w-0 flex-1 space-y-1">
                    <span className="block truncate text-xs text-mist">{teamName}</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={99}
                      value={draft[key] ?? ""}
                      onChange={(changeEvent) => {
                        const raw = changeEvent.target.value;
                        storeDraft({
                          ...draftRef.current,
                          [key]: raw === "" ? null : Math.max(0, Math.min(99, Math.trunc(Number(raw)))),
                        });
                      }}
                      className="w-full rounded-xl border border-white/10 bg-ink/40 px-3 py-3 text-center font-display text-lg text-bone"
                    />
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {!bothLinedUp ? <p className="text-sm text-clay">{t("sheets.closeNeedsLineup")}</p> : null}
          {canEdit ? (
            <Button
              className="w-full"
              isLoading={status === "saving" && draft.close}
              disabled={
                !bothLinedUp ||
                (needsPenalties && !hasPenalties) ||
                (draft.close && status === "offline") ||
                (isClosed && !hasChanges)
              }
              onClick={() =>
                askConfirmation({
                  title: t(isClosed ? "sheets.correctTitle" : "sheets.closeTitle"),
                  description: t("sheets.closeDescription", {
                    home: home.teamName,
                    away: away.teamName,
                    score: `${score.home} - ${score.away}`,
                  }),
                  confirmLabel: t(isClosed ? "sheets.correctAction" : "sheets.closeAction"),
                  tone: "primary",
                  run: async () => requestClose(),
                })
              }
            >
              {t(isClosed ? "sheets.correctAction" : "sheets.closeAction")}
            </Button>
          ) : null}
          {draft.close && status === "offline" ? (
            <p className="text-sm text-clay">{t("sheets.closeOffline")}</p>
          ) : null}
          {server.log && server.log.length > 0 ? (
            <div className="space-y-2 border-t border-white/8 pt-4">
              <h3 className="text-sm font-semibold text-bone">{t("sheets.logTitle")}</h3>
              <ul className="space-y-1 text-xs text-mist">
                {server.log.map((entry) => (
                  <li key={`${entry.createdAt}${entry.action}`}>
                    {formatEventDateTime(entry.createdAt, intlLocale)} ·{" "}
                    {t(`sheets.log_${entry.action}` as MessageKey, { name: entry.userName ?? "—" })}
                    {entry.homeScore !== null ? ` · ${entry.homeScore} - ${entry.awayScore}` : ""}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ),
    },
  ];

  /**
   * Output:
   * @returns JSX.Element — Planilla completa
   */
  return (
    <div className="space-y-5">
      {confirmationDialog}
      <div className="space-y-3 rounded-2xl border border-white/8 bg-pitch p-4">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <span className="text-right text-sm font-semibold text-bone [overflow-wrap:anywhere]">{home.teamName}</span>
          <span className="rounded-xl bg-white/5 px-4 py-2 font-display text-3xl tabular-nums text-bone">
            {score.home} - {score.away}
          </span>
          <span className="text-sm font-semibold text-bone [overflow-wrap:anywhere]">{away.teamName}</span>
        </div>
        <p
          role="status"
          className={cn(
            "text-center text-xs",
            status === "saved" ? "text-lime" : status === "saving" || status === "pending" ? "text-mist" : "text-clay",
          )}
        >
          {statusLabel[status]}
        </p>
      </div>

      {server.lockedReason ? <Alert tone="info">{server.lockedReason}</Alert> : null}
      {error ? <Alert>{error}</Alert> : null}
      {status === "conflict" ? (
        <div className="space-y-3 rounded-2xl border border-clay/40 bg-clay/10 p-4">
          <p className="text-sm text-bone">
            {t(server.canEdit ? "sheets.conflictBody" : "sheets.conflictLockedBody", {
              count: draft.incidents.length,
              serverCount: server.sheet.incidents.length,
            })}
          </p>
          <div className="flex flex-wrap gap-2">
            {server.canEdit ? (
              <Button
                onClick={() => {
                  storeDraft({ ...draftRef.current, version: server.sheet.version, sent: [] });
                  setStatus("pending");
                }}
              >
                {t("sheets.conflictUseMine")}
              </Button>
            ) : null}
            <Button variant="secondary" onClick={() => adoptServer(server)}>
              {t("sheets.conflictUseServer")}
            </Button>
          </div>
        </div>
      ) : null}

      <EventTabs tabs={tabs} />
    </div>
  );
}

/**
 * Propósito: Titular, suplente o no juega para cada jugador del plantel.
 */
function LineupTeam({
  team,
  draft,
  disabled,
  onChange,
}: {
  team: SheetTeam;
  draft: SheetDraft;
  disabled: boolean;
  onChange: (lineup: SheetDraft["lineup"]) => void;
}) {
  const { t } = useI18n();
  const roleById = new Map(draft.lineup.map(({ playerId, isStarter }) => [playerId, isStarter]));
  const withIncidents = new Set(
    draft.incidents.flatMap(({ playerId, playerInId }) => (playerInId === null ? [playerId] : [playerId, playerInId])),
  );

  /**
   * Propósito: Cambia el papel del jugador; null lo saca de la alineación.
   */
  function setRole(playerId: number, isStarter: boolean | null) {
    const rest = draft.lineup.filter((entry) => entry.playerId !== playerId);
    onChange(isStarter === null ? rest : [...rest, { playerId, isStarter }]);
  }

  const starters = team.players.filter(({ playerId }) => roleById.get(playerId) === true).length;
  /**
   * Output:
   * @returns JSX.Element — Jugadores del equipo
   */
  return (
    <section className="space-y-2">
      <h3 className="font-display text-lg text-bone">
        {team.teamName}{" "}
        <span className="text-sm text-mist">{t("sheets.startersCount", { count: starters })}</span>
      </h3>
      {team.players.length === 0 ? <Alert tone="info">{t("sheets.noRoster")}</Alert> : null}
      <ul className="space-y-2">
        {team.players.map((player) => {
          const role = roleById.get(player.playerId);
          const isBlocked = disabled || player.isSuspended;
          return (
            <li key={player.playerId} className="space-y-2 rounded-2xl border border-white/8 bg-pitch p-3">
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/8 font-display text-sm tabular-nums text-bone">
                  {player.jerseyNumber}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-bone">{player.fullName}</span>
                  <span className="text-xs text-mist">
                    {t("sheets.documentHint", { hint: player.documentHint })}
                  </span>
                </span>
                {player.isSuspended ? (
                  <span className="rounded-full bg-danger/15 px-2 py-1 text-xs text-danger">{t("sheets.suspended")}</span>
                ) : null}
              </div>
              {player.isSuspended ? null : (
                <div role="group" aria-label={player.fullName} className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      [true, t("sheets.starter")],
                      [false, t("sheets.substitute")],
                      [null, t("sheets.notPlaying")],
                    ] as const
                  ).map(([value, label]) => {
                    const isActive = (role ?? null) === value;
                    return (
                      <button
                        key={String(value)}
                        type="button"
                        aria-pressed={isActive}
                        disabled={isBlocked || (value === null && withIncidents.has(player.playerId))}
                        onClick={() => setRole(player.playerId, value)}
                        className={cn(
                          "min-h-11 rounded-xl border px-2 text-xs transition disabled:opacity-50",
                          isActive ? "border-lime/60 bg-lime/15 font-semibold text-lime" : "border-white/10 text-mist",
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Propósito: Anotar goles, tarjetas y cambios, y ver lo anotado por minuto.
 */
function IncidentsTab({
  home,
  away,
  draft,
  disabled,
  onChange,
}: {
  home: SheetTeam;
  away: SheetTeam;
  draft: SheetDraft;
  disabled: boolean;
  onChange: (incidents: SheetIncident[]) => void;
}) {
  const { t } = useI18n();
  const [side, setSide] = useState<"home" | "away">("home");
  const [type, setType] = useState<SheetIncidentType>("goal");
  const [playerId, setPlayerId] = useState("");
  const [playerInId, setPlayerInId] = useState("");
  const [minute, setMinute] = useState("");
  const lineupIds = new Set(draft.lineup.map((entry) => entry.playerId));
  const team = side === "home" ? home : away;
  const available = team.players.filter((player) => lineupIds.has(player.playerId));
  const playersById = new Map([...home.players, ...away.players].map((player) => [player.playerId, player]));
  const homeIds = new Set(home.players.map((player) => player.playerId));
  const isSubstitution = type === "substitution";
  const minuteValue = Number(minute);
  const isValid =
    playerId !== "" &&
    minute !== "" &&
    Number.isInteger(minuteValue) &&
    minuteValue >= 0 &&
    minuteValue <= SHEET_LIMITS.maxMinute &&
    (!isSubstitution || (playerInId !== "" && playerInId !== playerId));

  /**
   * Propósito: Agrega la incidencia y deja listo el minuto para la siguiente.
   */
  function add() {
    onChange([
      ...draft.incidents,
      {
        type,
        playerId: Number(playerId),
        minute: minuteValue,
        playerInId: isSubstitution ? Number(playerInId) : null,
      },
    ]);
    setPlayerId("");
    setPlayerInId("");
  }

  const label = (player: SheetPlayer | undefined) => (player ? `${player.jerseyNumber} · ${player.fullName}` : "—");
  const selectClass = "w-full rounded-xl border border-white/10 bg-ink/40 px-3 py-3 text-base text-bone";
  const chipClass = (isActive: boolean) =>
    cn(
      "min-h-11 rounded-xl border px-3 text-sm transition",
      isActive ? "border-lime/60 bg-lime/15 font-semibold text-lime" : "border-white/10 text-mist",
    );
  const ordered = draft.incidents
    .map((incident, index) => ({ incident, index }))
    .sort((left, right) => left.incident.minute - right.incident.minute || left.index - right.index);

  /**
   * Output:
   * @returns JSX.Element — Formulario e incidencias
   */
  return (
    <div className="space-y-5">
      {disabled ? null : (
        <div className="space-y-3 rounded-2xl border border-white/8 bg-pitch p-4">
          <div role="group" aria-label={t("sheets.team")} className="grid grid-cols-2 gap-2">
            {(["home", "away"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={side === value}
                onClick={() => {
                  setSide(value);
                  setPlayerId("");
                  setPlayerInId("");
                }}
                className={cn(chipClass(side === value), "truncate")}
              >
                {(value === "home" ? home : away).teamName}
              </button>
            ))}
          </div>
          <div role="group" aria-label={t("sheets.incidentType")} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {SHEET_INCIDENT_TYPES.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => setType(value)}
                className={chipClass(type === value)}
              >
                <span aria-hidden="true">{INCIDENT_ICONS[value]}</span> {t(INCIDENT_KEYS[value])}
              </button>
            ))}
          </div>
          {available.length === 0 ? (
            <p className="text-sm text-clay">{t("sheets.incidentsNeedLineup")}</p>
          ) : (
            <div className="grid grid-cols-[1fr_5.5rem] gap-2">
              <label className="space-y-1">
                <span className="text-xs text-mist">{t(isSubstitution ? "sheets.playerOut" : "sheets.player")}</span>
                <select value={playerId} onChange={(changeEvent) => setPlayerId(changeEvent.target.value)} className={selectClass}>
                  <option value="">{t("sheets.choosePlayer")}</option>
                  {available.map((player) => (
                    <option key={player.playerId} value={player.playerId}>
                      {label(player)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs text-mist">{t("sheets.minute")}</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={SHEET_LIMITS.maxMinute}
                  value={minute}
                  onChange={(changeEvent) => setMinute(changeEvent.target.value)}
                  className={cn(selectClass, "text-center")}
                />
              </label>
              {isSubstitution ? (
                <label className="col-span-2 space-y-1">
                  <span className="text-xs text-mist">{t("sheets.playerIn")}</span>
                  <select value={playerInId} onChange={(changeEvent) => setPlayerInId(changeEvent.target.value)} className={selectClass}>
                    <option value="">{t("sheets.choosePlayer")}</option>
                    {available
                      .filter((player) => String(player.playerId) !== playerId)
                      .map((player) => (
                        <option key={player.playerId} value={player.playerId}>
                          {label(player)}
                        </option>
                      ))}
                  </select>
                </label>
              ) : null}
            </div>
          )}
          <Button className="w-full" disabled={!isValid || draft.incidents.length >= SHEET_LIMITS.maxIncidents} onClick={add}>
            {t("sheets.addIncident")}
          </Button>
        </div>
      )}
      {ordered.length === 0 ? (
        <p className="text-sm text-mist">{t("sheets.incidentsEmpty")}</p>
      ) : (
        <ul className="space-y-2">
          {ordered.map(({ incident, index }) => (
            <li key={index} className="flex items-center gap-3 rounded-2xl border border-white/8 bg-pitch px-3 py-2">
              <span className="w-9 shrink-0 text-right font-display tabular-nums text-bone">{incident.minute}′</span>
              <span aria-hidden="true">{INCIDENT_ICONS[incident.type]}</span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate text-bone">
                  {label(playersById.get(incident.playerId))}
                  {incident.playerInId !== null ? ` → ${label(playersById.get(incident.playerInId))}` : ""}
                </span>
                <span className="text-xs text-mist">
                  {t(INCIDENT_KEYS[incident.type])} · {homeIds.has(incident.playerId) ? home.teamName : away.teamName}
                </span>
              </span>
              {disabled ? null : (
                <button
                  type="button"
                  aria-label={t("sheets.removeIncident", {
                    type: t(INCIDENT_KEYS[incident.type]),
                    player: playersById.get(incident.playerId)?.fullName ?? "",
                  })}
                  onClick={() => onChange(draft.incidents.filter((_, position) => position !== index))}
                  className="grid size-11 shrink-0 place-items-center rounded-full text-danger hover:bg-danger/10"
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
