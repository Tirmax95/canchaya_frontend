"use client";

import { useI18n } from "@/core/i18n/provider";
import { rankDiscipline, rankScorers, type PlayerStats } from "@/domain/match-sheet";

/**
 * Propósito: Tabla de jugadores con columnas numéricas.
 */
function PlayersTable({
  players,
  columns,
  emptyLabel,
}: {
  players: PlayerStats[];
  columns: Array<{ label: string; getValue: (player: PlayerStats) => number | string }>;
  emptyLabel: string;
}) {
  const { t } = useI18n();
  if (players.length === 0) {
    return <p className="text-sm text-mist">{emptyLabel}</p>;
  }
  /**
   * Output:
   * @returns JSX.Element — Tabla
   */
  return (
    <div className="overflow-x-auto rounded-2xl border border-white/8 bg-pitch">
      <table className="w-full text-sm">
        <thead className="text-xs uppercase tracking-[0.12em] text-mist">
          <tr>
            <th scope="col" className="px-4 py-3 text-left font-medium">
              {t("sheets.player")}
            </th>
            {columns.map((column) => (
              <th key={column.label} scope="col" className="px-3 py-3 text-right font-medium">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {players.map((player) => (
            <tr key={player.playerId} className="border-t border-white/6">
              <td className="px-4 py-3">
                <span className="block text-bone">{player.fullName}</span>
                <span className="text-xs text-mist">
                  {player.teamName} · #{player.jerseyNumber}
                </span>
              </td>
              {columns.map((column) => (
                <td key={column.label} className="px-3 py-3 text-right font-display tabular-nums text-bone">
                  {column.getValue(player)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Propósito: Tabla de goleadores.
 */
export function ScorersView({ players }: { players: PlayerStats[] }) {
  const { t } = useI18n();
  /**
   * Output:
   * @returns JSX.Element — Goles y partidos
   */
  return (
    <PlayersTable
      players={rankScorers(players)}
      emptyLabel={t("sheets.scorersEmpty")}
      columns={[
        { label: t("sheets.colGoals"), getValue: (player) => player.goals },
        { label: t("events.colPlayed"), getValue: (player) => player.played },
      ]}
    />
  );
}

/**
 * Propósito: Tarjetas y fechas de suspensión pendientes.
 */
export function DisciplineView({ players }: { players: PlayerStats[] }) {
  const { t } = useI18n();
  /**
   * Output:
   * @returns JSX.Element — Tarjetas por jugador
   */
  return (
    <PlayersTable
      players={rankDiscipline(players)}
      emptyLabel={t("sheets.disciplineEmpty")}
      columns={[
        { label: t("sheets.colYellows"), getValue: (player) => player.yellows },
        { label: t("sheets.colReds"), getValue: (player) => player.reds },
        { label: t("sheets.colSuspension"), getValue: (player) => player.pendingSuspension || "—" },
      ]}
    />
  );
}
