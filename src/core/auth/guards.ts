import { AppError } from "@/core/errors/app-error";
import { isAdmin, isOrganizer, isStaff } from "@/core/auth/roles";
import { requireSession } from "@/core/auth/session";
import type { SessionUser } from "@/domain/user";

/**
 * Propósito: Exige rol de staff antes de mutaciones administrativas. Una sesión "ver como"
 * (solo lectura) nunca muta, aunque el backend también lo bloquee.
 */
export async function requireStaff(): Promise<SessionUser> {
  /**
   * Output:
   * @returns SessionUser — Staff autenticado
   */
  return requireWriteAccess(isStaff);
}

/**
 * Propósito: Exige staff o creador de torneos. A qué torneos llega cada uno lo valida el backend.
 */
export async function requireEventManager(): Promise<SessionUser> {
  /**
   * Output:
   * @returns SessionUser — Puede administrar torneos
   */
  return requireWriteAccess((user) => isStaff(user) || isOrganizer(user));
}

/**
 * Propósito: Sesión con permiso de escritura que cumple la regla de rol.
 */
async function requireWriteAccess(isAllowed: (user: SessionUser) => boolean): Promise<SessionUser> {
  const session = await requireSession();
  if (session.isReadOnly) {
    /**
     * Output:
     * @throws AppError — 403 en la vista de solo lectura del super admin
     */
    throw new AppError("FORBIDDEN", "La vista \"ver como\" es de solo lectura", 403);
  }
  if (!isAllowed(session)) {
    /**
     * Output:
     * @throws AppError — 403 si el rol no alcanza
     */
    throw new AppError(
      "FORBIDDEN",
      "No tienes permisos para administrar CanchaYa",
      403,
    );
  }

  /**
   * Output:
   * @returns SessionUser — Sesión autorizada
   */
  return session;
}

/**
 * Propósito: Exige admin de plataforma (super admin) para las operaciones globales de la plataforma.
 */
export async function requireSuperAdmin(): Promise<SessionUser> {
  const session = await requireSession();
  if (!isAdmin(session) || session.twoFactorSetupRequired || session.isReadOnly) {
    /**
     * Output:
     * @throws AppError — 403 si no es admin con 2FA, o si la sesión es "ver como"
     */
    throw new AppError("FORBIDDEN", "Solo el super admin puede realizar esta acción", 403);
  }
  /**
   * Output:
   * @returns SessionUser — Super admin autenticado
   */
  return session;
}
