"use client";

import { useI18n } from "@/core/i18n/provider";
import type { EventDetail } from "@/domain/events";
import type { EventActionInput } from "@/domain/schemas";
import { ContactLinks } from "@/features/messaging/contact-links";
import { toWhatsappNumber } from "@/domain/messaging";
import { Alert } from "@/shared/ui/alert";
import { Button } from "@/shared/ui/button";
import { useState } from "react";

/**
 * Propósito: Estado de la aprobación de la sede. La sede decide; el creador ve en qué va.
 */
export function VenueApproval({
  detail,
  runAction,
}: {
  detail: EventDetail;
  runAction: (input: EventActionInput) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [reason, setReason] = useState("");
  const [isWorking, setIsWorking] = useState(false);
  const { event, organizer, viewer } = detail;

  if (event.organizerId == null) {
    return null;
  }

  /**
   * Propósito: Envía la decisión una sola vez.
   */
  async function decide(input: EventActionInput) {
    setIsWorking(true);
    await runAction(input);
    setIsWorking(false);
  }

  const notice =
    event.venueApproval === "pending"
      ? t(viewer.canDecideVenue ? "roles.approvalAsk" : "roles.approvalPending", {
          venue: detail.venue?.name ?? event.establishmentName,
        })
      : event.venueApproval === "rejected"
        ? t("roles.approvalRejected", { reason: event.venueDecisionReason ?? "—" })
        : event.status === "draft"
          ? t("roles.approvalApproved")
          : null;

  /**
   * Output:
   * @returns JSX.Element — Aviso, contacto del creador y decisión
   */
  return (
    <div className="space-y-3">
      {notice ? <Alert tone={event.venueApproval === "rejected" ? undefined : "info"}>{notice}</Alert> : null}
      {organizer ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/8 bg-pitch p-4 text-sm text-mist">
          <span>
            {t("roles.organizedBy")}: <span className="text-bone">{organizer.fullName || organizer.email}</span>
          </span>
          <ContactLinks
            whatsapp={toWhatsappNumber(organizer.phone)}
            email={organizer.email}
            subject={event.name}
            message={event.name}
          />
        </div>
      ) : null}
      {viewer.canDecideVenue && event.venueApproval === "pending" ? (
        <div className="space-y-3 rounded-2xl border border-lime/30 bg-lime/5 p-4">
          <Button isLoading={isWorking} onClick={() => decide({ action: "approve_venue" })}>
            {t("roles.approve")}
          </Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              value={reason}
              maxLength={300}
              onChange={(changeEvent) => setReason(changeEvent.target.value)}
              placeholder={t("roles.rejectReason")}
              aria-label={t("roles.rejectReason")}
              className="flex-1 rounded-2xl border border-white/10 bg-ink/40 px-4 py-2.5 text-sm text-bone"
            />
            <Button
              variant="danger"
              disabled={reason.trim().length < 3 || isWorking}
              onClick={() => decide({ action: "reject_venue", reason: reason.trim() })}
            >
              {t("roles.reject")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
