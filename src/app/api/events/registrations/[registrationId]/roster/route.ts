import { requireSession } from "@/core/auth/session";
import { handleRoute, parsePositiveIntParam, readJsonBody } from "@/core/http/route";
import { saveRoster } from "@/data/match-sheet.repository";
import { parseSchema, saveRosterSchema } from "@/domain/schemas";

/**
 * Propósito: Guarda el plantel. El backend valida que sea el capitán o el organizador.
 */
export async function PUT(
  request: Request,
  context: { params: Promise<{ registrationId: string }> },
) {
  return handleRoute(async () => {
    await requireSession();
    const registrationId = parsePositiveIntParam((await context.params).registrationId, "inscripción");
    return saveRoster(registrationId, parseSchema(saveRosterSchema, await readJsonBody(request)));
  }, "No se pudo guardar el plantel");
}
