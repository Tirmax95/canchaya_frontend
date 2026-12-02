import { getTranslator } from "@/core/i18n/get-locale";
import type { MessageKey } from "@/core/i18n/messages";
import { LandingIcon, type LandingIconName } from "@/features/landing/landing-icon";
import { ButtonLink } from "@/shared/ui/button";
import type { CSSProperties } from "react";

/** Cupos del partido de ejemplo en la tarjeta. Debe coincidir con `--story-filled` en globals.css. */
const STORY_SLOTS = 10;

const STORY_CHAPTERS: readonly (readonly [LandingIconName, MessageKey, MessageKey])[] = [
  ["calendar", "landing.story1Title", "landing.story1Body"],
  ["userPlus", "landing.story2Title", "landing.story2Body"],
  ["team", "landing.story3Title", "landing.story3Body"],
  ["trophy", "landing.story4Title", "landing.story4Body"],
];

/**
 * Propósito: Scrollytelling de "partidos con cupos". En escritorio con scroll-driven animations
 * la sección se fija y el scroll vertical mueve los capítulos en horizontal (con parallax y una
 * tarjeta cuyos cupos se llenan). Sin soporte, en móvil o con reduced motion es un carrusel
 * horizontal normal con scroll-snap. Toda la lógica es CSS (ver "Scrollytelling" en globals.css).
 */
export async function MatchStory() {
  const { t } = await getTranslator();

  /**
   * Output:
   * @returns JSX.Element — Sección narrativa con carrusel horizontal
   */
  return (
    <section className="story relative border-y border-white/8 bg-pitch/40" aria-labelledby="landing-story">
      <div className="story-pin mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)] md:items-center md:gap-12">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.28em] text-lime">{t("landing.storyKicker")}</p>
          <h2 id="landing-story" className="mt-3 font-display text-4xl text-bone text-balance sm:text-5xl">
            {t("landing.storyTitle")}
          </h2>

          <div aria-hidden="true" className="mt-8 rounded-3xl border border-white/10 bg-ink p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="rounded-full bg-lime/10 px-3 py-1 text-xs font-semibold text-lime">
                {t("landing.storyCardKicker")}
              </span>
              <LandingIcon name="userPlus" className="size-5 text-mist" />
            </div>
            <p className="mt-4 font-display text-2xl text-bone">{t("landing.storyCardTitle")}</p>
            <div className="mt-4 grid grid-cols-5 gap-2">
              {Array.from({ length: STORY_SLOTS }, (_, index) => (
                <span
                  key={index}
                  className="story-dot h-3 rounded-full bg-lime"
                  style={{ "--n": index } as CSSProperties}
                />
              ))}
            </div>
            <p className="mt-4 text-sm text-mist">
              <span className="story-count font-display text-xl text-bone" />
              <span className="font-display text-xl text-bone">/{STORY_SLOTS}</span> {t("landing.storyCardSlots")}
            </p>
          </div>

          <div aria-hidden="true" className="mt-6 hidden h-1 overflow-hidden rounded-full bg-white/10 md:block">
            <div className="story-progress h-full origin-left rounded-full bg-lime" />
          </div>
          <p className="story-hint mt-3 hidden text-xs uppercase tracking-[0.24em] text-mist">
            {t("landing.storyHint")}
          </p>
          <p className="story-swipe-hint mt-6 text-xs uppercase tracking-[0.24em] text-mist">
            {t("landing.storySwipeHint")}
          </p>
          {/* Fuera de la tira que se desplaza: siempre visible y alcanzable con teclado. */}
          <div className="mt-6">
            <ButtonLink href="/partidos/nuevo">{t("landing.storyCta")}</ButtonLink>
          </div>
        </div>

        <div className="story-window" tabIndex={0} aria-label={t("landing.storyKicker")}>
          <ol className="story-track flex">
            {STORY_CHAPTERS.map(([icon, titleKey, bodyKey], index) => (
              <li key={titleKey} className="story-panel relative flex flex-col justify-center overflow-hidden">
                <span
                  aria-hidden="true"
                  className="story-num pointer-events-none absolute -top-6 right-0 font-display text-[9rem] leading-none text-transparent [-webkit-text-stroke:1px_rgba(214,242,106,0.35)] sm:text-[12rem]"
                >
                  0{index + 1}
                </span>
                <div className="relative rounded-[28px] border border-white/10 bg-pitch/90 p-6 backdrop-blur sm:p-8">
                  <span className="grid size-12 place-items-center rounded-2xl bg-lime text-ink">
                    <LandingIcon name={icon} className="size-6" />
                  </span>
                  <p className="mt-6 text-xs font-semibold uppercase tracking-[0.24em] text-lime">
                    {index + 1} / {STORY_CHAPTERS.length}
                  </p>
                  <h3 className="mt-2 font-display text-3xl text-bone sm:text-4xl">{t(titleKey)}</h3>
                  <p className="mt-3 max-w-md text-base leading-7 text-mist">{t(bodyKey)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
