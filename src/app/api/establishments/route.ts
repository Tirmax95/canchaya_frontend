import { requireStaff } from "@/core/auth/guards";
import { handleRoute, readJsonBody } from "@/core/http/route";
import {
  createEstablishment,
  listEstablishments,
} from "@/data/establishment.repository";
import { establishmentSchema, parseSchema } from "@/domain/schemas";

/**
 * Propósito: Lista sedes públicas.
 */
export async function GET() {
  return handleRoute(async () => {
    return { establishments: await listEstablishments() };
  }, "No se pudieron cargar las sedes");
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    await requireStaff();
    const input = parseSchema(establishmentSchema, await readJsonBody(request));
    const establishment = await createEstablishment(input);
    return { establishment };
  }, "No se pudo crear la sede");
}
