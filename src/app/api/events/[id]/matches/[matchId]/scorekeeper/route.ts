import { requireEventManager } from "@/core/auth/guards";
import { handleRoute, parsePositiveIntParam, readJsonBody } from "@/core/http/route";
import { assignScorekeeper } from "@/data/match-sheet.repository";
import { assignScorekeeperSchema, parseSchema } from "@/domain/schemas";

/**
 * Propósito: Asigna o quita el planillero del partido.
 */
export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string; matchId: string }> },
) {
  return handleRoute(async () => {
    await requireEventManager();
    const params = await context.params;
    const { email } = parseSchema(assignScorekeeperSchema, await readJsonBody(request));
    await assignScorekeeper(
      parsePositiveIntParam(params.id, "evento"),
      parsePositiveIntParam(params.matchId, "partido"),
      email,
    );
    return { ok: true };
  }, "No se pudo asignar el planillero");
}
