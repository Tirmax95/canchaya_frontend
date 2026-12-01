import type { Metadata, Viewport } from "next";
import { Outfit, Syne } from "next/font/google";
import { cookies } from "next/headers";
import { getSession, toClientUser } from "@/core/auth/session";
import { getTranslator } from "@/core/i18n/get-locale";
import { I18nProvider } from "@/core/i18n/provider";
import { buildSideMenu } from "@/features/navigation/build-menu";
import {
  SIDEBAR_COLLAPSED_VALUE,
  SIDEBAR_COOKIE_NAME,
} from "@/features/navigation/sidebar-preference";
import { QueryProvider } from "@/widgets/query-provider";
import { SessionProvider } from "@/widgets/session-provider";
import { AppShell } from "@/widgets/app-shell";
import { ClientErrorReporter } from "@/widgets/client-error-reporter";
import { SiteFooter } from "@/widgets/site-footer";
import { SiteHeader } from "@/widgets/site-header";
import "./globals.css";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
});

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
});

export const dynamic = "force-dynamic";

/** Color de la barra del navegador y de la app instalada (fondo `ink`). */
const THEME_COLOR = "#08110c";

/**
 * `viewport-fit=cover` deja pintar bajo el notch y la barra de inicio del iPhone; el header y
 * la barra inferior compensan con `env(safe-area-inset-*)`.
 */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME_COLOR,
  colorScheme: "dark",
};

/**
 * Propósito: Metadata del documento según el idioma de la cookie o Accept-Language.
 */
export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getTranslator();
  /**
   * Output:
   * @returns Metadata — Título y descripción localizados
   */
  return {
    title: {
      default: t("meta.defaultTitle"),
      template: t("meta.titleTemplate"),
    },
    description: t("meta.description"),
    applicationName: "CanchaYa",
    // "Añadir a pantalla de inicio" en iOS abre a pantalla completa, como la app.
    appleWebApp: { capable: true, title: "CanchaYa", statusBarStyle: "black-translucent" },
  };
}

/**
 * Propósito: Shell global: tipografía, sesión hidratada y navegación.
 */
export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [session, { locale, t }, cookieStore] = await Promise.all([
    getSession(),
    getTranslator(),
    cookies(),
  ]);
  const menu =
    session && !session.twoFactorSetupRequired ? await buildSideMenu(session, t) : null;
  const isSidebarCollapsed =
    cookieStore.get(SIDEBAR_COOKIE_NAME)?.value === SIDEBAR_COLLAPSED_VALUE;

  /**
   * Output:
   * @returns JSX.Element — Documento HTML de la app
   */
  return (
    <html lang={locale}>
      <body className={`${outfit.variable} ${syne.variable} antialiased`}>
        <I18nProvider locale={locale}>
          <QueryProvider>
            <SessionProvider user={session ? toClientUser(session) : null}>
              <ClientErrorReporter />
              <div className="flex min-h-screen flex-col">
                <SiteHeader hasMobileNav={menu !== null} />
                <AppShell
                  menu={menu}
                  initialCollapsed={isSidebarCollapsed}
                  footer={<SiteFooter />}
                >
                  {children}
                </AppShell>
              </div>
            </SessionProvider>
          </QueryProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
