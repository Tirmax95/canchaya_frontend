import { requireSession } from "@/core/auth/session";
import { handleRoute, parsePositiveIntParam, readJsonBody } from "@/core/http/route";
import { getMatchSheet, saveMatchSheet } from "@/data/match-sheet.repository";
import { parseSchema, saveSheetSchema } from "@/domain/schemas";

type SheetRouteContext = { params: Promise<{ id: string; matchId: string }> };

/**
 * Propósito: Última versión de la planilla. El backend valida que sea su planillero u organizador.
 */
export async function GET(_request: Request, context: SheetRouteContext) {
  return handleRoute(async () => {
    await requireSession();
    const params = await context.params;
    return getMatchSheet(
      parsePositiveIntParam(params.id, "evento"),
      parsePositiveIntParam(params.matchId, "partido"),
    );
  }, "No se pudo cargar la planilla");
}

/**
 * Propósito: Guarda o cierra la planilla.
 */
export async function PUT(request: Request, context: SheetRouteContext) {
  return handleRoute(async () => {
    await requireSession();
    const params = await context.params;
    const input = parseSchema(saveSheetSchema, await readJsonBody(request));
    return saveMatchSheet(
      parsePositiveIntParam(params.id, "evento"),
      parsePositiveIntParam(params.matchId, "partido"),
      input,
    );
  }, "No se pudo guardar la planilla");
}
