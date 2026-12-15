import assert from "node:assert/strict";
import test from "node:test";

import {
  isMobileTabActive,
  pickMobileSectionTabs,
  resolveMobileHomeHref,
} from "./mobile-tabs";

const PLAYER_ITEMS = [
  "/partidos",
  "/retos",
  "/equipos",
  "/eventos",
  "/establecimientos",
  "/reservas",
  "/mensajes",
  "/perfil",
].map((href) => ({ href }));

test("el jugador ve Sedes, Eventos, Reservas y Mensajes, como la app", () => {
  assert.deepEqual(
    pickMobileSectionTabs(PLAYER_ITEMS).map((item) => item.href),
    ["/establecimientos", "/eventos", "/reservas", "/mensajes"],
  );
  assert.equal(resolveMobileHomeHref(PLAYER_ITEMS), "/");
});

test("el staff empieza por su agenda y su Inicio es el dashboard", () => {
  const staff = ["/admin", "/admin/reservas", "/admin/canchas", "/partidos", "/mensajes", "/perfil"].map(
    (href) => ({ href }),
  );
  assert.deepEqual(
    pickMobileSectionTabs(staff).map((item) => item.href),
    ["/admin/reservas", "/mensajes", "/partidos"],
  );
  assert.equal(resolveMobileHomeHref(staff), "/admin");
});

test("quien administra y juega no gasta dos pestañas en la misma sección", () => {
  const ownerWhoPlays = [
    ...["/admin", "/admin/reservas", "/admin/eventos", "/admin/establecimientos"].map((href) => ({ href })),
    ...PLAYER_ITEMS,
  ];
  assert.deepEqual(
    pickMobileSectionTabs(ownerWhoPlays).map((item) => item.href),
    ["/admin/reservas", "/admin/eventos", "/mensajes", "/partidos"],
  );
});

test("no repite rutas ni pasa del máximo", () => {
  const items = [{ href: "/eventos" }, { href: "/eventos" }, { href: "/reservas" }];
  assert.deepEqual(pickMobileSectionTabs(items, 1), [{ href: "/eventos" }]);
  assert.deepEqual(pickMobileSectionTabs([]), []);
});

test("la pestaña activa respeta raíz exacta y subrutas", () => {
  assert.equal(isMobileTabActive("/", "/"), true);
  assert.equal(isMobileTabActive("/", "/eventos"), false);
  assert.equal(isMobileTabActive("/admin", "/admin/reservas"), false);
  assert.equal(isMobileTabActive("/eventos", "/eventos/42"), true);
  assert.equal(isMobileTabActive("/reservas", "/reservasx"), false);
});
