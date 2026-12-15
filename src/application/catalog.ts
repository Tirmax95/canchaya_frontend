import { isAdmin, isStaff } from "@/core/auth/roles";
import { getSession } from "@/core/auth/session";
import {
  listEstablishments,
  listManagedEstablishments,
} from "@/data/establishment.repository";
import { listFields, listManagedFields } from "@/data/field.repository";
import type { EstablishmentCatalogItem } from "@/domain/establishment";
import type { FieldCatalogItem } from "@/domain/field";

/**
 * Propósito: Arma el catálogo de sedes con conteo y precio mínimo en O(n).
 * Precarga canchas en paralelo para evitar N+1 por establecimiento.
 */
export async function getEstablishmentCatalog(): Promise<
  EstablishmentCatalogItem[]
> {
  const [establishments, fields] = await Promise.all([
    listEstablishments(),
    listFields(),
  ]);

  const fieldsByEstablishment = new Map<number, typeof fields>();
  for (const field of fields) {
    const current = fieldsByEstablishment.get(field.establishmentId) ?? [];
    current.push(field);
    fieldsByEstablishment.set(field.establishmentId, current);
  }

  /**
   * Output:
   * @returns EstablishmentCatalogItem[] — Sedes con métricas de canchas
   */
  return establishments.map((establishment) => {
    const venueFields =
      fieldsByEstablishment.get(establishment.establishmentId) ?? [];
    const prices = venueFields.map((field) => field.basePricePerHour);
    return {
      ...establishment,
      fieldCount: venueFields.length,
      minPricePerHour: prices.length ? Math.min(...prices) : null,
    };
  });
}

/**
 * Propósito: Une canchas con su sede en un solo par de fetches.
 */
export async function getFieldCatalog(): Promise<FieldCatalogItem[]> {
  const [fields, establishments] = await Promise.all([
    listFields(),
    listEstablishments(),
  ]);
  const establishmentsById = new Map(
    establishments.map((establishment) => [
      establishment.establishmentId,
      establishment,
    ]),
  );

  /**
   * Output:
   * @returns FieldCatalogItem[] — Canchas enriquecidas con nombre de sede
   */
  return fields.map((field) => {
    const establishment = establishmentsById.get(field.establishmentId);
    return {
      ...field,
      establishmentName: establishment?.name ?? "Sede",
      establishmentAddress: establishment?.address ?? "",
    };
  });
}

/**
 * Propósito: Catálogo de sedes que el actor puede administrar.
 */
export async function getManagedEstablishmentCatalog(): Promise<
  EstablishmentCatalogItem[]
> {
  const [establishments, fields] = await Promise.all([
    listManagedEstablishments(),
    listManagedFields(),
  ]);
  const fieldsByEstablishment = new Map<number, typeof fields>();
  for (const field of fields) {
    const current = fieldsByEstablishment.get(field.establishmentId) ?? [];
    current.push(field);
    fieldsByEstablishment.set(field.establishmentId, current);
  }
  /**
   * Output:
   * @returns EstablishmentCatalogItem[] — Sedes del tenant
   */
  return establishments.map((establishment) => {
    const venueFields =
      fieldsByEstablishment.get(establishment.establishmentId) ?? [];
    const prices = venueFields.map((field) => field.basePricePerHour);
    return {
      ...establishment,
      fieldCount: venueFields.length,
      minPricePerHour: prices.length ? Math.min(...prices) : null,
    };
  });
}

/**
 * Propósito: Canchas administrables con nombre de sede. Un par de fetches.
 */
export async function getManagedFieldCatalog(): Promise<FieldCatalogItem[]> {
  const [fields, establishments] = await Promise.all([
    listManagedFields(),
    listManagedEstablishments(),
  ]);
  const establishmentsById = new Map(
    establishments.map((establishment) => [
      establishment.establishmentId,
      establishment,
    ]),
  );
  /**
   * Output:
   * @returns FieldCatalogItem[] — Canchas del tenant
   */
  return fields.map((field) => {
    const establishment = establishmentsById.get(field.establishmentId);
    return {
      ...field,
      establishmentName: establishment?.name ?? "Sede",
      establishmentAddress: establishment?.address ?? "",
    };
  });
}

/**
 * Propósito: Lo público más lo propio, sin repetir. Un dueño también juega: ve todas las sedes y,
 * además, las suyas aunque aún no estén publicadas.
 */
async function withOwnItems<T>(
  loadPublic: () => Promise<T[]>,
  loadManaged: () => Promise<T[]>,
  getId: (item: T) => number,
): Promise<T[]> {
  const session = await getSession();
  const [publicItems, ownItems] = await Promise.all([
    loadPublic(),
    session && isStaff(session) && !isAdmin(session) ? loadManaged() : [],
  ]);
  /**
   * Output:
   * @returns T[] — Catálogo visible para el usuario actual
   */
  return [...new Map([...ownItems, ...publicItems].map((item) => [getId(item), item])).values()];
}

/**
 * Propósito: Catálogo de sedes visible para el usuario actual.
 */
export async function getVisibleEstablishmentCatalog(): Promise<EstablishmentCatalogItem[]> {
  /**
   * Output:
   * @returns EstablishmentCatalogItem[] — Sedes públicas y propias
   */
  return withOwnItems(
    getEstablishmentCatalog,
    getManagedEstablishmentCatalog,
    (establishment) => establishment.establishmentId,
  );
}

/**
 * Propósito: Catálogo de canchas visible para el usuario actual.
 */
export async function getVisibleFieldCatalog(): Promise<FieldCatalogItem[]> {
  /**
   * Output:
   * @returns FieldCatalogItem[] — Canchas públicas y propias
   */
  return withOwnItems(getFieldCatalog, getManagedFieldCatalog, (field) => field.id);
}

export function filterFieldsByEstablishment(
  fields: FieldCatalogItem[],
  establishmentId: number,
): FieldCatalogItem[] {
  /**
   * Output:
   * @returns FieldCatalogItem[] — Canchas de esa sede
   */
  return fields.filter((field) => field.establishmentId === establishmentId);
}
