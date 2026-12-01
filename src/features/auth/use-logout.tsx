"use client";

import { useI18n } from "@/core/i18n/provider";
import { useConfirmAction } from "@/shared/ui/confirm-dialog";
import { useRouter } from "next/navigation";
import { useState } from "react";

/**
 * Propósito: Cierre de sesión con confirmación, compartido por el header de escritorio y la
 * hoja "Menú" del móvil. El BFF borra la cookie; aquí solo se navega y se refresca el árbol RSC.
 */
export function useLogout() {
  const router = useRouter();
  const { t } = useI18n();
  const { askConfirmation, confirmationDialog } = useConfirmAction();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  /**
   * Propósito: Cierra sesión contra el BFF y refresca el árbol RSC.
   */
  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
    /**
     * Output:
     * Side effects — Invalida cookie y recarga navegación
     */
  }

  /**
   * Propósito: Pide confirmación antes de cerrar la sesión.
   */
  function requestLogout() {
    askConfirmation({
      title: t("nav.logoutTitle"),
      description: t("nav.logoutDescription"),
      confirmLabel: t("nav.logoutConfirm"),
      tone: "danger",
      run: handleLogout,
    });
    /**
     * Output:
     * Side effects — Abre el modal; la sesión sigue abierta hasta aceptar
     */
  }

  /**
   * Output:
   * @returns Acción de logout, estado de carga y el modal que hay que pintar
   */
  return { requestLogout, isLoggingOut, confirmationDialog };
}
