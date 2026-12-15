"use client";

import { useI18n } from "@/core/i18n/provider";
import { EVENT_LIMITS } from "@/domain/events";
import type { RosterPlayer, TeamRoster } from "@/domain/match-sheet";
import { Alert } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/input";
import { useState } from "react";

interface RosterRow {
  key: string;
  playerId?: number;
  userId: number | null;
  fullName: string;
  document: string;
  jersey: string;
}

/**
 * Propósito: Filas editables a partir del plantel guardado.
 */
function toRows(players: RosterPlayer[]): RosterRow[] {
  /**
   * Output:
   * @returns RosterRow[] — Una por jugador
   */
  return players.map((player) => ({
    key: `p${player.playerId}`,
    playerId: player.playerId,
    userId: player.userId,
    fullName: player.fullName,
    document: player.document,
    jersey: String(player.jerseyNumber),
  }));
}

/**
 * Propósito: Plantel del equipo: nombre, documento y camiseta. Sirve al capitán y al organizador,
 * y admite jugadores sin cuenta.
 */
export function RosterEditor({ roster }: { roster: TeamRoster }) {
  const { t } = useI18n();
  const [rows, setRows] = useState(() => toRows(roster.players));
  const [newRowId, setNewRowId] = useState(1);
  const [isSaving, setIsSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "info" | "danger"; text: string } | null>(null);
  const { canEdit, event } = roster;
  const maxPlayers = event.maxPlayersPerTeam ?? EVENT_LIMITS.maxPlayersPerTeam;
  const usedUserIds = new Set(rows.map((row) => row.userId));
  const suggested = roster.teamMembers.filter((member) => !usedUserIds.has(member.userId));

  const update = (key: string, changes: Partial<RosterRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)));

  /**
   * Propósito: Agrega una fila vacía o con un integrante del equipo.
   */
  function addRow(member?: { userId: number; fullName: string }) {
    setRows((current) => [
      ...current,
      {
        key: `n${newRowId}`,
        userId: member?.userId ?? null,
        fullName: member?.fullName ?? "",
        document: "",
        jersey: "",
      },
    ]);
    setNewRowId(newRowId + 1);
  }

  /**
   * Propósito: Guarda el plantel completo.
   */
  async function save(submitEvent: React.FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault();
    setIsSaving(true);
    setFeedback(null);
    try {
      const response = await fetch(`/api/events/registrations/${roster.registration.registrationId}/roster`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          players: rows.map((row) => ({
            player_id: row.playerId,
            user_id: row.userId,
            full_name: row.fullName,
            document: row.document,
            jersey_number: Number(row.jersey),
          })),
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as Partial<TeamRoster> & { message?: string };
      if (!response.ok || !payload.players) {
        setFeedback({ tone: "danger", text: payload.message ?? t("sheets.rosterFailed") });
        return;
      }
      setRows(toRows(payload.players));
      setFeedback({ tone: "info", text: t("sheets.rosterSaved") });
    } catch {
      setFeedback({ tone: "danger", text: t("sheets.rosterFailed") });
    } finally {
      setIsSaving(false);
    }
    /**
     * Output:
     * Side effects — Plantel guardado o aviso de error
     */
  }

  /**
   * Output:
   * @returns JSX.Element — Formulario del plantel
   */
  return (
    <form onSubmit={save} className="space-y-4">
      <Alert tone="info">{t("sheets.rosterPrivacy")}</Alert>
      {canEdit ? null : <Alert tone="info">{t("sheets.rosterLocked")}</Alert>}
      <p className="text-sm text-mist">
        {t("sheets.rosterCount", { count: rows.length, min: event.minPlayersPerTeam, max: maxPlayers })}
      </p>
      <ul className="space-y-3">
        {rows.map((row, index) => (
          <li key={row.key}>
            <fieldset disabled={!canEdit} className="space-y-3 rounded-2xl border border-white/8 bg-pitch p-4">
              <legend className="sr-only">{t("sheets.rosterPlayer", { number: index + 1 })}</legend>
              <TextField
                id={`${row.key}-name`}
                label={t("sheets.rosterName")}
                required
                minLength={3}
                maxLength={100}
                value={row.fullName}
                onChange={(changeEvent) => update(row.key, { fullName: changeEvent.target.value })}
              />
              <div className="grid grid-cols-[1fr_6rem] gap-3">
                <TextField
                  id={`${row.key}-document`}
                  label={t("sheets.rosterDocument")}
                  required
                  minLength={4}
                  maxLength={29}
                  autoComplete="off"
                  value={row.document}
                  onChange={(changeEvent) => update(row.key, { document: changeEvent.target.value })}
                />
                <TextField
                  id={`${row.key}-jersey`}
                  label={t("sheets.rosterJersey")}
                  required
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={999}
                  value={row.jersey}
                  onChange={(changeEvent) => update(row.key, { jersey: changeEvent.target.value })}
                />
              </div>
              {canEdit ? (
                <button
                  type="button"
                  onClick={() => setRows((current) => current.filter((item) => item.key !== row.key))}
                  className="min-h-11 text-sm text-danger hover:underline"
                >
                  {t("sheets.rosterRemove")}
                </button>
              ) : null}
            </fieldset>
          </li>
        ))}
      </ul>
      {canEdit ? (
        <>
          {rows.length < maxPlayers ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => addRow()}>
                {t("sheets.rosterAdd")}
              </Button>
              {suggested.map((member) => (
                <Button key={member.userId} variant="ghost" onClick={() => addRow(member)}>
                  + {member.fullName || t("sheets.rosterMember")}
                </Button>
              ))}
            </div>
          ) : null}
          {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}
          <Button type="submit" isLoading={isSaving} className="w-full sm:w-auto">
            {t("sheets.rosterSave")}
          </Button>
        </>
      ) : null}
    </form>
  );
}
