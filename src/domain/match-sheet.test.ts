import assert from "node:assert/strict";
import test from "node:test";
import {
  computeSheetScore,
  parseSheetDraft,
  rankDiscipline,
  rankScorers,
  reconcileDraft,
  type PlayerStats,
  type SheetDraft,
  type SheetIncident,
} from "@/domain/match-sheet";

const goal: SheetIncident = { type: "goal", playerId: 1, minute: 5, playerInId: null };
const lineup = [{ playerId: 1, isStarter: true }];

function draft(partial: Partial<SheetDraft>): SheetDraft {
  return {
    version: 2,
    lineup,
    incidents: [goal],
    homePenalties: null,
    awayPenalties: null,
    close: false,
    sent: [],
    ...partial,
  };
}

test("el marcador sale de los goles y el autogol suma al rival", () => {
  const incidents: SheetIncident[] = [
    goal,
    { ...goal, type: "penalty_goal", playerId: 2 },
    { ...goal, type: "own_goal", playerId: 2 },
    { ...goal, type: "yellow" },
  ];
  assert.deepEqual(computeSheetScore(incidents, new Set([1])), { home: 2, away: 1 });
});

test("el borrador del teléfono se envía, se descarta o entra en conflicto", () => {
  const empty = { lineup, incidents: [] };
  // Misma versión: lo del teléfono es más nuevo.
  assert.deepEqual(reconcileDraft(draft({}), { ...empty, status: "open", version: 2 }), {
    state: "pending",
    version: 2,
  });
  // El guardado llegó aunque se perdiera la respuesta.
  assert.equal(
    reconcileDraft(draft({}), { lineup, incidents: [goal], status: "open", version: 3 }).state,
    "saved",
  );
  // Llegó un guardado propio anterior y se siguió anotando sin señal: no es conflicto.
  assert.deepEqual(reconcileDraft(draft({ sent: [empty, { lineup: [], incidents: [] }] }), { ...empty, status: "open", version: 3 }), {
    state: "pending",
    version: 3,
  });
  // Otra persona guardó algo distinto: se pregunta, nunca se pisa.
  assert.equal(reconcileDraft(draft({}), { ...empty, status: "open", version: 3 }).state, "conflict");
  // Falta cerrar: mismo contenido, pero el cierre no ha llegado.
  assert.equal(
    reconcileDraft(draft({ close: true }), { lineup, incidents: [goal], status: "open", version: 2 }).state,
    "pending",
  );
});

test("un borrador corrupto se ignora", () => {
  assert.equal(parseSheetDraft(null), null);
  assert.equal(parseSheetDraft("{mal"), null);
  assert.equal(parseSheetDraft('{"version":1}'), null);
  assert.equal(parseSheetDraft(JSON.stringify(draft({})))?.version, 2);
});

test("goleadores y disciplina en orden", () => {
  const player = (playerId: number, partial: Partial<PlayerStats>): PlayerStats => ({
    playerId,
    fullName: `Jugador ${playerId}`,
    jerseyNumber: playerId,
    registrationId: 1,
    teamName: "A",
    played: 2,
    goals: 0,
    yellows: 0,
    reds: 0,
    pendingSuspension: 0,
    ...partial,
  });
  const players = [
    player(1, { goals: 2 }),
    player(2, { goals: 2, played: 1, yellows: 2 }),
    player(3, { reds: 1, pendingSuspension: 1 }),
    player(4, {}),
  ];
  assert.deepEqual(rankScorers(players).map(({ playerId }) => playerId), [2, 1]);
  assert.deepEqual(rankDiscipline(players).map(({ playerId }) => playerId), [3, 2]);
});
