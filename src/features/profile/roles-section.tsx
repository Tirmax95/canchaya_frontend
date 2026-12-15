"use client";

import { useI18n } from "@/core/i18n/provider";
import type { UserRole } from "@/domain/user";
import { Alert } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { TextField } from "@/shared/ui/input";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Propósito: Roles de la cuenta. Una persona puede jugar, tener sedes y crear torneos a la vez:
 * cada rol se suma sin quitar los demás.
 */
export function RolesSection({ roles }: { roles: UserRole[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [organizationName, setOrganizationName] = useState("");
  const [isVenueFormOpen, setIsVenueFormOpen] = useState(false);
  const [working, setWorking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isOrganizer = roles.includes("tournament_organizer");
  const isOwner = roles.includes("establishment_owner");

  /**
   * Propósito: Activa el rol y abre su panel.
   */
  async function activate(body: { role: string; organization_name?: string }, destination: string) {
    setWorking(body.role);
    setError(null);
    try {
      const response = await fetch("/api/auth/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (response.ok) {
        router.push(destination);
        router.refresh();
        return;
      }
      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      setError(payload.message ?? t("roles.activateFailed"));
    } catch {
      setError(t("roles.activateFailed"));
    }
    setWorking(null);
  }

  const activeBadge = (
    <span className="rounded-full bg-lime/15 px-3 py-1 text-xs font-semibold text-lime">{t("roles.active")}</span>
  );
  const row = "flex flex-wrap items-center justify-between gap-3 border-t border-white/8 pt-4";
  const link = "text-sm font-semibold text-lime hover:underline";

  /**
   * Output:
   * @returns JSX.Element — Jugador, creador y dueño
   */
  return (
    <section className="space-y-4 rounded-2xl sm:rounded-[32px] border border-white/8 bg-pitch p-4 sm:p-6">
      <div>
        <h2 className="font-display text-lg text-bone">{t("roles.title")}</h2>
        <p className="text-sm text-mist">{t("roles.description")}</p>
      </div>
      {error ? <Alert>{error}</Alert> : null}
      <div className={row}>
        <div className="min-w-0 flex-1">
          <p className="text-bone">{t("roles.player")}</p>
          <p className="text-xs text-mist">{t("roles.playerHint")}</p>
        </div>
        {activeBadge}
      </div>
      <div className={row}>
        <div className="min-w-0 flex-1">
          <p className="text-bone">{t("roles.organizer")}</p>
          <p className="text-xs text-mist">{t("roles.organizerHint")}</p>
        </div>
        {isOrganizer ? (
          <Link href="/mis-torneos" className={link}>
            {t("nav.myTournaments")}
          </Link>
        ) : (
          <Button
            variant="secondary"
            isLoading={working === "tournament_organizer"}
            disabled={working !== null}
            onClick={() => activate({ role: "tournament_organizer" }, "/mis-torneos")}
          >
            {t("roles.activate")}
          </Button>
        )}
      </div>
      <div className={row}>
        <div className="min-w-0 flex-1">
          <p className="text-bone">{t("roles.owner")}</p>
          <p className="text-xs text-mist">{t("roles.ownerHint")}</p>
        </div>
        {isOwner ? (
          <Link href="/admin" className={link}>
            {t("roles.openPanel")}
          </Link>
        ) : (
          <Button variant="secondary" aria-expanded={isVenueFormOpen} onClick={() => setIsVenueFormOpen(!isVenueFormOpen)}>
            {t("roles.registerVenue")}
          </Button>
        )}
      </div>
      {isVenueFormOpen && !isOwner ? (
        <form
          className="space-y-3"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault();
            void activate({ role: "establishment_owner", organization_name: organizationName.trim() }, "/admin");
          }}
        >
          <TextField
            name="organization_name"
            label={t("roles.venueName")}
            hint={t("roles.venueNameHint")}
            required
            minLength={2}
            maxLength={80}
            value={organizationName}
            onChange={(changeEvent) => setOrganizationName(changeEvent.target.value)}
          />
          <Button type="submit" isLoading={working === "establishment_owner"} disabled={working !== null}>
            {t("roles.createVenue")}
          </Button>
        </form>
      ) : null}
    </section>
  );
}
