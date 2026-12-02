import { ESTABLISHMENT_AMENITIES } from "@/domain/establishment";
import { getTranslator } from "@/core/i18n/get-locale";
import type { MessageKey } from "@/core/i18n/messages";
import { FeaturedEstablishments } from "@/features/catalog/featured-establishments";
import { AmenityIcon } from "@/features/catalog/venue-icons";
import { LandingIcon, type LandingIconName } from "@/features/landing/landing-icon";
import { MatchStory } from "@/features/landing/match-story";
import { ButtonLink } from "@/shared/ui/button";
import { Spinner } from "@/shared/ui/spinner";
import Link from "next/link";
import { Suspense, type CSSProperties } from "react";

/** Buzón público que Cloudflare Email Routing reenvía al equipo. */
const CONTACT_EMAIL = "hola@canchaya.app";

type ServiceItem = readonly [LandingIconName, MessageKey, MessageKey];

const PLAYER_SERVICES: readonly ServiceItem[] = [
  ["search", "landing.player1Title", "landing.player1Body"],
  ["calendar", "landing.player2Title", "landing.player2Body"],
  ["card", "landing.player3Title", "landing.player3Body"],
  ["userPlus", "landing.player4Title", "landing.player4Body"],
  ["team", "landing.player5Title", "landing.player5Body"],
  ["chat", "landing.player6Title", "landing.player6Body"],
];

const VENUE_SERVICES: readonly ServiceItem[] = [
  ["store", "landing.venue1Title", "landing.venue1Body"],
  ["board", "landing.venue2Title", "landing.venue2Body"],
  ["pulse", "landing.venue3Title", "landing.venue3Body"],
  ["wallet", "landing.venue4Title", "landing.venue4Body"],
  ["trophy", "landing.venue5Title", "landing.venue5Body"],
  ["shield", "landing.venue6Title", "landing.venue6Body"],
];

const TOURNAMENT_FORMATS: readonly MessageKey[] = [
  "landing.formatLeague",
  "landing.formatKnockout",
  "landing.formatGroups",
  "landing.formatOpen",
];

const TOURNAMENT_STEPS: readonly MessageKey[] = [
  "landing.tournamentStep1",
  "landing.tournamentStep2",
  "landing.tournamentStep3",
  "landing.tournamentStep4",
];

/** Retraso de entrada (hero) o turno en la cascada de revelado (scroll). */
function motionVars(index: number): CSSProperties {
  return { "--i": index, "--delay": `${120 + index * 110}ms` } as CSSProperties;
}

/**
 * Propósito: Landing de producto. El hero no espera al API; el catálogo va en Suspense.
 * Las animaciones son CSS puro (ver "Portada" en globals.css) y se apagan con reduced motion.
 */
export default async function HomePage() {
  const { t } = await getTranslator();
  const steps = [
    ["01", t("home.step1Title"), t("home.step1Body")],
    ["02", t("home.step2Title"), t("home.step2Body")],
    ["03", t("home.step3Title"), t("home.step3Body")],
  ] as const;
  const amenityLabels = ESTABLISHMENT_AMENITIES.map((amenity) => ({
    amenity,
    label: t(`venue.amenity_${amenity}`),
  }));
  const ownersMailto = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(t("landing.ownersEmailSubject"))}`;

  /**
   * Output:
   * @returns JSX.Element — Home de marketing: servicios, torneos, sedes y llamados a la acción
   */
  return (
    <div className="overflow-x-clip">
      {/* Hero */}
      <section className="relative overflow-hidden pitch-grid">
        <div
          aria-hidden="true"
          className="landing-glow pointer-events-none absolute -left-32 -top-32 size-[28rem] rounded-full bg-lime/10 blur-3xl"
        />
        <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:py-28">
          <div>
            <p
              className="landing-rise text-xs font-semibold uppercase tracking-[0.32em] text-lime"
              style={motionVars(0)}
            >
              {t("home.kicker")}
            </p>
            <h1
              className="landing-rise mt-4 max-w-xl font-display text-6xl leading-[0.9] text-bone text-balance sm:text-7xl"
              style={motionVars(1)}
            >
              {t("home.title")}
            </h1>
            <p className="landing-rise mt-6 max-w-lg text-base leading-7 text-mist" style={motionVars(2)}>
              {t("home.body")}
            </p>
            <div className="landing-rise mt-8 flex flex-wrap gap-3" style={motionVars(3)}>
              <ButtonLink href="/partidos">{t("home.seeMatches")}</ButtonLink>
              <ButtonLink href="/establecimientos" variant="secondary">
                {t("home.exploreVenues")}
              </ButtonLink>
              <ButtonLink href="/registro" variant="ghost">
                {t("home.createAccount")}
              </ButtonLink>
            </div>
          </div>
          <div className="landing-rise relative" style={motionVars(2)}>
            <div className="relative min-h-80 h-full overflow-hidden rounded-[36px] border border-white/10">
              <div
                className="landing-zoom absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage:
                    "url(https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1400&q=80)",
                }}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/20 to-transparent" />
              <div className="absolute bottom-0 p-6">
                <p className="font-display text-3xl text-bone">{t("home.heroCardTitle")}</p>
                <p className="mt-1 text-sm text-mist">{t("home.heroCardBody")}</p>
              </div>
            </div>
            <div className="landing-float absolute -left-4 top-8 hidden items-center gap-2 rounded-full border border-white/12 bg-ink/85 px-4 py-2 text-sm font-medium text-bone shadow-xl backdrop-blur sm:flex">
              <span className="grid size-6 place-items-center rounded-full bg-lime text-ink">
                <LandingIcon name="check" className="size-4" />
              </span>
              {t("landing.heroChipBooking")}
            </div>
            <div
              className="landing-float absolute -right-3 top-1/3 hidden items-center gap-2 rounded-full border border-white/12 bg-ink/85 px-4 py-2 text-sm font-medium text-bone shadow-xl backdrop-blur sm:flex"
              style={{ animationDelay: "-3s" }}
            >
              <LandingIcon name="userPlus" className="size-4 text-lime" />
              {t("landing.heroChipMatches")}
            </div>
          </div>
        </div>
      </section>

      {/* Servicios */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24" aria-labelledby="landing-services">
        <div className="landing-reveal max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">
            {t("landing.servicesKicker")}
          </p>
          <h2 id="landing-services" className="mt-3 font-display text-4xl text-bone text-balance sm:text-5xl">
            {t("landing.servicesTitle")}
          </h2>
          <p className="mt-4 text-base text-mist">{t("landing.servicesBody")}</p>
        </div>
        <div className="mt-12 grid gap-10 lg:grid-cols-2">
          {(
            [
              ["landing.playersTitle", PLAYER_SERVICES],
              ["landing.venuesTitle", VENUE_SERVICES],
            ] as const
          ).map(([titleKey, items]) => (
            <div key={titleKey}>
              <h3 className="landing-reveal border-b border-white/10 pb-3 font-display text-2xl text-bone">
                {t(titleKey)}
              </h3>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {items.map(([icon, itemTitle, itemBody], index) => (
                  <li
                    key={itemTitle}
                    className="landing-reveal group rounded-2xl border border-white/8 bg-pitch p-5 transition duration-300 hover:-translate-y-1 hover:border-lime/40 hover:bg-turf/60"
                    style={motionVars(index % 2)}
                  >
                    <span className="grid size-11 place-items-center rounded-xl bg-lime/10 text-lime transition duration-300 group-hover:bg-lime group-hover:text-ink">
                      <LandingIcon name={icon} className="size-5" />
                    </span>
                    <p className="mt-4 font-semibold text-bone">{t(itemTitle)}</p>
                    <p className="mt-1 text-sm leading-6 text-mist">{t(itemBody)}</p>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* Partidos con cupos: scrollytelling horizontal */}
      <MatchStory />

      {/* Cómo funciona */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24" aria-labelledby="landing-steps">
        <div className="landing-reveal mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">{t("landing.stepsKicker")}</p>
          <h2 id="landing-steps" className="mt-3 font-display text-4xl text-bone text-balance">
            {t("landing.stepsTitle")}
          </h2>
        </div>
        <ol className="grid gap-6 md:grid-cols-3">
          {steps.map(([step, title, copy], index) => (
            <li
              key={step}
              className="landing-reveal relative overflow-hidden rounded-2xl border border-white/8 bg-pitch p-4 sm:rounded-[28px] sm:p-6"
              style={motionVars(index)}
            >
              <p className="font-display text-4xl text-lime">{step}</p>
              <h3 className="mt-3 font-display text-2xl text-bone">{title}</h3>
              <p className="mt-2 text-sm text-mist">{copy}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Torneos */}
      <section className="border-y border-white/8 bg-pitch/60" aria-labelledby="landing-tournaments">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <div className="landing-reveal">
              <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">
                {t("landing.tournamentsKicker")}
              </p>
              <h2 id="landing-tournaments" className="mt-3 font-display text-4xl text-bone text-balance sm:text-5xl">
                {t("landing.tournamentsTitle")}
              </h2>
              <p className="mt-4 text-base leading-7 text-mist">{t("landing.tournamentsBody")}</p>
            </div>
            <ul className="landing-reveal mt-6 flex flex-wrap gap-2" aria-label={t("landing.tournamentsKicker")}>
              {TOURNAMENT_FORMATS.map((format) => (
                <li key={format} className="rounded-full border border-lime/30 bg-lime/10 px-4 py-1.5 text-sm text-lime">
                  {t(format)}
                </li>
              ))}
            </ul>
            <ol className="mt-8 space-y-4">
              {TOURNAMENT_STEPS.map((stepKey, index) => (
                <li key={stepKey} className="landing-reveal flex items-start gap-4" style={motionVars(index)}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full bg-lime font-display text-sm text-ink">
                    {index + 1}
                  </span>
                  <span className="pt-1 text-bone">{t(stepKey)}</span>
                </li>
              ))}
            </ol>
            <div className="landing-reveal mt-8">
              <ButtonLink href="/eventos" variant="secondary">
                {t("landing.seeEvents")}
              </ButtonLink>
            </div>
          </div>
          <div className="landing-reveal relative mx-auto w-full max-w-md">
            <svg
              aria-hidden="true"
              viewBox="0 0 400 320"
              className="w-full text-lime"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              {[30, 100, 190, 260].map((y) => (
                <rect key={y} x="10" y={y} width="110" height="34" rx="10" className="fill-ink" strokeOpacity={0.5} />
              ))}
              {[65, 225].map((y) => (
                <rect key={y} x="160" y={y} width="110" height="34" rx="10" className="fill-ink" strokeOpacity={0.7} />
              ))}
              <rect x="300" y="145" width="90" height="34" rx="10" className="fill-lime" />
              <path
                pathLength={1}
                className="landing-draw"
                d="M120 47h20v35h20M120 117h20v-35M120 207h20v35h20M120 277h20v-35M270 82h15v80h15M270 242h15v-80"
              />
              <path
                className="text-ink"
                stroke="currentColor"
                strokeWidth={2.4}
                d="M335 154h20v7a10 10 0 0 1-20 0v-7Zm10 17v4m-6 0h12"
              />
            </svg>
          </div>
        </div>
      </section>

      {/* Servicios de las sedes */}
      <section className="py-16 sm:py-24" aria-labelledby="landing-amenities">
        <div className="landing-reveal mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">{t("landing.amenitiesKicker")}</p>
          <h2 id="landing-amenities" className="mt-3 max-w-2xl font-display text-4xl text-bone text-balance">
            {t("landing.amenitiesTitle")}
          </h2>
        </div>
        <div className="landing-marquee-track mt-10">
          <div className="landing-marquee flex w-max gap-3">
            {[0, 1].map((copy) => (
              <ul key={copy} aria-hidden={copy === 1 ? true : undefined} className="flex gap-3">
                {amenityLabels.map(({ amenity, label }) => (
                  <li
                    key={amenity}
                    className="flex items-center gap-2 whitespace-nowrap rounded-full border border-white/10 bg-pitch px-5 py-3 text-sm text-bone"
                  >
                    <AmenityIcon amenity={amenity} className="text-lime" />
                    {label}
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </div>
      </section>

      {/* Sedes destacadas */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 sm:pb-24">
        <div className="landing-reveal mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">{t("home.featuredKicker")}</p>
            <h2 className="mt-2 font-display text-4xl text-bone">{t("home.featuredTitle")}</h2>
          </div>
          <Link href="/establecimientos" className="text-sm text-lime hover:underline">
            {t("home.seeAll")}
          </Link>
        </div>
        <Suspense fallback={<Spinner label={t("home.searchingVenues")} />}>
          <FeaturedEstablishments />
        </Suspense>
      </section>

      {/* Dueños de sedes + cierre */}
      <section className="mx-auto grid max-w-6xl gap-6 px-4 pb-20 sm:px-6 lg:grid-cols-[1.3fr_1fr]">
        <div className="landing-reveal relative overflow-hidden rounded-[32px] bg-lime p-8 text-ink sm:p-10">
          <svg
            aria-hidden="true"
            viewBox="0 0 360 240"
            className="absolute -right-16 -top-10 w-80 opacity-20"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
          >
            <rect x="10" y="10" width="340" height="220" />
            <line x1="180" y1="10" x2="180" y2="230" />
            <circle cx="180" cy="120" r="44" />
          </svg>
          <p className="relative text-xs font-bold uppercase tracking-[0.28em]">{t("landing.ownersKicker")}</p>
          <h2 className="relative mt-3 font-display text-4xl leading-none text-balance sm:text-5xl">
            {t("landing.ownersTitle")}
          </h2>
          <p className="relative mt-4 max-w-md text-base leading-7 text-ink/80">{t("landing.ownersBody")}</p>
          <a
            href={ownersMailto}
            className="group relative mt-8 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 text-sm font-semibold text-lime transition hover:bg-pitch"
          >
            {t("landing.ownersCta")}
            <LandingIcon name="arrow" className="size-4 transition-transform group-hover:translate-x-1" />
          </a>
        </div>
        <div
          className="landing-reveal flex flex-col justify-between rounded-[32px] border border-white/10 bg-pitch p-8 sm:p-10"
          style={motionVars(1)}
        >
          <div>
            <h2 className="font-display text-4xl text-bone">{t("landing.finalTitle")}</h2>
            <p className="mt-3 text-base leading-7 text-mist">{t("landing.finalBody")}</p>
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/registro">{t("home.createAccount")}</ButtonLink>
            <ButtonLink href="/establecimientos" variant="secondary">
              {t("home.exploreVenues")}
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}
