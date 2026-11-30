import assert from "node:assert/strict";
import test from "node:test";
import { isSafeImageSrc, publicOrigin, toSafeInternalPath } from "./url";

test("toSafeInternalPath conserva rutas internas", () => {
  assert.equal(toSafeInternalPath("/reservas?x=1#a"), "/reservas?x=1#a");
  assert.equal(toSafeInternalPath(["/perfil", "/otra"]), "/perfil");
});

test("toSafeInternalPath bloquea open redirects", () => {
  for (const candidate of [
    "//evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\\evil.com",
    "https://evil.com",
    "evil.com",
    "",
  ]) {
    assert.equal(toSafeInternalPath(candidate), null, JSON.stringify(candidate));
  }
});

test("isSafeImageSrc acepta http(s) y portadas propias", () => {
  assert.equal(isSafeImageSrc("https://images.unsplash.com/a.jpg"), true);
  assert.equal(isSafeImageSrc("/uploads/events/3f2b8c1e-9a4d-4c2b-8f1e-2d3c4b5a6f70.svg"), true);
});

test("isSafeImageSrc rechaza javascript:, data: y rutas manipuladas", () => {
  for (const candidate of [
    "javascript:alert(1)",
    "data:image/svg+xml,<svg onload=alert(1)>",
    "/uploads/events/../../.env",
    "/uploads/events/foto.png",
    "/admin",
    "",
  ]) {
    assert.equal(isSafeImageSrc(candidate), false, candidate);
  }
});

test("publicOrigin usa la URL pública configurada en vez del host interno", () => {
  assert.equal(
    publicOrigin("https://localhost:3001", "https://3-18-211-225.sslip.io/"),
    "https://3-18-211-225.sslip.io",
  );
  assert.equal(publicOrigin("http://localhost:3001", "https://canchaya.co/app"), "https://canchaya.co");
});

test("publicOrigin cae al origen del request sin URL válida", () => {
  // Sin `undefined`: activaría el valor por defecto (NEXT_PUBLIC_APP_URL, definido en CI)
  for (const configured of ["", "canchaya.co", "javascript:alert(1)"]) {
    assert.equal(publicOrigin("http://localhost:3001", configured), "http://localhost:3001");
  }
});
