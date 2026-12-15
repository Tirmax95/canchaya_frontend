import { STAFF_ROLES, type SessionUser, type UserRole } from "@/domain/user";

/**
 * Propósito: Comprueba si el usuario tiene al menos uno de los roles requeridos.
 */
export function hasAnyRole(
  user: Pick<SessionUser, "roles">,
  allowedRoles: readonly UserRole[],
): boolean {
  const allowed = new Set(allowedRoles);
  /**
   * Output:
   * @returns boolean — True si hay intersección de roles
   */
  return user.roles.some((role) => allowed.has(role));
}

/**
 * Propósito: True si es administrador de plataforma.
 */
export function isAdmin(user: Pick<SessionUser, "roles">): boolean {
  /**
   * Output:
   * @returns boolean — True solo para admin global
   */
  return hasAnyRole(user, ["admin"]);
}

/**
 * Propósito: True para admin, owner o manager. Evita repetir la lista STAFF.
 */
export function isStaff(user: Pick<SessionUser, "roles">): boolean {
  /**
   * Output:
   * @returns boolean — True si puede administrar catálogo/reservas
   */
  return hasAnyRole(user, STAFF_ROLES);
}

/**
 * Propósito: True si creó la capacidad de organizar torneos en su perfil. No da acceso a la
 * administración de sedes.
 */
export function isOrganizer(user: Pick<SessionUser, "roles">): boolean {
  /**
   * Output:
   * @returns boolean — True si es creador de torneos
   */
  return hasAnyRole(user, ["tournament_organizer"]);
}

/**
 * Propósito: Filtro previo para cancelar una reserva: dueño o staff, nunca en la vista de
 * solo lectura. No distingue tenant: que el staff pertenezca al club de la cancha lo
 * comprueba el backend (`assertCanModerateReservation`), que es quien evita el IDOR.
 */
export function canManageReservation(
  user: SessionUser,
  reservationUserId: number,
): boolean {
  /**
   * Output:
   * @returns boolean — True si es dueño de la reserva o staff
   */
  return !user.isReadOnly && (user.id === reservationUserId || isStaff(user));
}
