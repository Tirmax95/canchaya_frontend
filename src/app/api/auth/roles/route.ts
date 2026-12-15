import { AppError } from "@/core/errors/app-error";
import { refreshSession, requireSession } from "@/core/auth/session";
import { handleRoute, readJsonBody } from "@/core/http/route";
import { activateOwnRole } from "@/data/auth.repository";
import { activateRoleSchema, parseSchema } from "@/domain/schemas";

/**
 * Propósito: La cuenta se suma el rol de creador de torneos o de dueño de sede, sin perder los
 * que ya tiene.
 */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const session = await requireSession();
    if (session.isReadOnly) {
      throw new AppError("FORBIDDEN", "La vista \"ver como\" es de solo lectura", 403);
    }
    const input = parseSchema(activateRoleSchema, await readJsonBody(request));
    await activateOwnRole(input);
    await refreshSession({ roles: [...new Set([...session.roles, input.role])] });
    return { ok: true };
  }, "No se pudo activar el rol");
}
