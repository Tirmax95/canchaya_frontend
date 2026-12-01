"use client";

import { useI18n } from "@/core/i18n/provider";
import {
  isMobileTabActive,
  pickMobileSectionTabs,
  resolveMobileHomeHref,
} from "@/domain/mobile-tabs";
import { useLogout } from "@/features/auth/use-logout";
import { LanguageSwitcher } from "@/features/i18n/language-switcher";
import type { SideMenuSection } from "@/features/navigation/build-menu";
import { MenuIcon, MenuSection, type SideMenuItem } from "@/features/navigation/side-menu";
import { cn } from "@/shared/lib/cn";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const MESSAGES_PATH = "/mensajes";

/**
 * Propósito: Navegación de móvil con el lenguaje de la app: barra de pestañas fija abajo
 * (Inicio · secciones principales · Menú) y una hoja inferior con el menú completo, el idioma
 * y "Salir". Solo existe por debajo de `md`; en escritorio sigue el menú lateral.
 */
export function MobileNav({
  sections,
  workspaceLabel,
  pathname,
  unreadMessages,
}: {
  sections: SideMenuSection[];
  workspaceLabel: string;
  pathname: string;
  unreadMessages: number;
}) {
  const { t } = useI18n();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const closeMenu = useCallback(() => setIsMenuOpen(false), []);
  const allItems = sections.flatMap((section) => section.items);
  const homeHref = resolveMobileHomeHref(allItems);
  const sectionTabs = pickMobileSectionTabs(allItems.filter((item) => item.href !== homeHref));
  const tabHrefs = new Set([homeHref, ...sectionTabs.map((item) => item.href)]);
  const isMenuActive =
    !isMobileTabActive(homeHref, pathname) &&
    !sectionTabs.some((item) => isMobileTabActive(item.href, pathname));
  // Si Mensajes no tiene pestaña propia, el aviso de no leídos se muestra en "Menú".
  const menuBadge = tabHrefs.has(MESSAGES_PATH) ? 0 : unreadMessages;

  useEffect(() => {
    // Al navegar desde la hoja, se cierra sola.
    setIsMenuOpen(false);
  }, [pathname]);

  const homeTab: SideMenuItem = { href: homeHref, label: t("nav.home"), icon: "home" };

  /**
   * Output:
   * @returns JSX.Element — Barra inferior + hoja de menú (ocultas desde `md`)
   */
  return (
    <>
      <nav
        aria-label={t("nav.mainTabs")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-white/8 bg-pitch/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <ul className="mx-auto flex h-16 max-w-xl items-stretch px-[max(0.25rem,env(safe-area-inset-left))]">
          {[homeTab, ...sectionTabs].map((item) => (
            <li key={item.href} className="min-w-0 flex-1">
              <TabLink
                href={item.href}
                label={item.label}
                icon={item.icon}
                badge={item.href === MESSAGES_PATH ? unreadMessages : 0}
                isActive={isMobileTabActive(item.href, pathname)}
              />
            </li>
          ))}
          <li className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              aria-haspopup="dialog"
              aria-expanded={isMenuOpen}
              className={cn(
                "flex h-full w-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
                isMenuActive || isMenuOpen ? "text-lime" : "text-mist/80",
              )}
            >
              <TabGlyph icon="menu" badge={menuBadge} />
              <span className="max-w-full truncate px-0.5">{t("nav.menuLabel")}</span>
            </button>
          </li>
        </ul>
      </nav>
      <MobileMenuSheet
        isOpen={isMenuOpen}
        onClose={closeMenu}
        sections={sections}
        workspaceLabel={workspaceLabel}
        pathname={pathname}
      />
    </>
  );
}

/**
 * Propósito: Pestaña con ícono arriba y etiqueta corta abajo, como `@react-navigation/bottom-tabs`.
 */
function TabLink({
  href,
  label,
  icon,
  badge,
  isActive,
}: {
  href: string;
  label: string;
  icon: SideMenuItem["icon"];
  badge: number;
  isActive: boolean;
}) {
  /**
   * Output:
   * @returns JSX.Element — Enlace de pestaña
   */
  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
        isActive ? "text-lime" : "text-mist/80 active:text-bone",
      )}
    >
      <TabGlyph icon={icon} badge={badge} />
      <span className="max-w-full truncate px-0.5">{label}</span>
      {badge > 0 ? <span className="sr-only">, {badge} sin leer</span> : null}
    </Link>
  );
}

/**
 * Propósito: Ícono de pestaña con contador opcional (no leídos), como `tabBarBadge` de la app.
 */
function TabGlyph({ icon, badge }: { icon: SideMenuItem["icon"] | "menu"; badge: number }) {
  /**
   * Output:
   * @returns JSX.Element — Ícono 22px con burbuja lima
   */
  return (
    <span className="relative" aria-hidden="true">
      <MenuIcon icon={icon} size={22} />
      {badge > 0 ? (
        <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-lime px-1 text-center text-[10px] font-bold leading-4 text-ink">
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}
    </span>
  );
}

/**
 * Propósito: Hoja inferior modal con el menú completo. Usa `<dialog>` nativo: atrapa el foco,
 * cierra con Escape y vuelve el foco al botón que la abrió.
 */
function MobileMenuSheet({
  isOpen,
  onClose,
  sections,
  workspaceLabel,
  pathname,
}: {
  isOpen: boolean;
  onClose: () => void;
  sections: SideMenuSection[];
  workspaceLabel: string;
  pathname: string;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { requestLogout, isLoggingOut, confirmationDialog } = useLogout();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen && !dialog.open) {
      dialog.showModal();
      document.documentElement.style.overflow = "hidden";
    } else if (!isOpen && dialog.open) {
      dialog.close();
    }
    if (!isOpen) document.documentElement.style.overflow = "";
  }, [isOpen]);

  useEffect(() => {
    // Si el componente se desmonta con la hoja abierta (logout), se libera el scroll.
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    // Desde `md` la hoja queda oculta, pero un `<dialog>` modal abierto dejaría la página
    // inerte (p. ej. al girar el teléfono): se cierra al cruzar el breakpoint.
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (desktop.matches) onClose();
    };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [isOpen, onClose]);

  /**
   * Output:
   * @returns JSX.Element — `<dialog>` anclado abajo
   */
  return (
    <>
      <dialog
        ref={dialogRef}
        aria-label={t("nav.menuLabel")}
        onClose={onClose}
        onClick={(event) => {
          // Tocar el fondo (fuera de la hoja) la cierra.
          if (event.target === event.currentTarget) onClose();
        }}
        className="mobile-sheet max-h-[85dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl border-t border-white/10 bg-pitch p-0 text-bone backdrop:bg-ink/70 backdrop:backdrop-blur-sm md:hidden"
      >
        <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
          <div aria-hidden="true" className="mx-auto h-1 w-10 rounded-full bg-white/15" />
          <div className="mt-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-lime">
                {t("nav.menuLabel")}
              </p>
              <p className="truncate font-display text-lg text-bone">{workspaceLabel}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={t("nav.closeMenu")}
              className="grid size-10 shrink-0 place-items-center rounded-full bg-white/5 text-bone"
            >
              <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {sections.map((section) => (
              <MenuSection
                key={section.title}
                title={section.title}
                items={section.items}
                pathname={pathname}
              />
            ))}
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/8 pt-5">
            <LanguageSwitcher />
            <button
              type="button"
              onClick={() => {
                // El modal de confirmación no se puede tocar detrás de un `<dialog>` modal.
                onClose();
                requestLogout();
              }}
              disabled={isLoggingOut}
              className="rounded-full border border-white/12 px-5 py-2.5 text-sm font-semibold text-bone transition active:bg-white/5 disabled:opacity-60"
            >
              {t("nav.logout")}
            </button>
          </div>
        </div>
      </dialog>
      {confirmationDialog}
    </>
  );
}
