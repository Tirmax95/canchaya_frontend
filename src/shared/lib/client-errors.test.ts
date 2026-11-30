import assert from "node:assert/strict";
import test from "node:test";
import { isBrowserExtensionError } from "./client-errors";

test("isBrowserExtensionError detecta stacks solo de extensiones", () => {
  const chrome =
    "TypeError: Cannot read properties of undefined (reading 'M_ID')\n" +
    "    at h (chrome-extension://abc/executors/200.js:1:761)\n" +
    "    at C (chrome-extension://abc/executors/200.js:1:1442)";
  assert.equal(isBrowserExtensionError({ stack: chrome }), true);
  assert.equal(isBrowserExtensionError({ stack: "f@moz-extension://x/a.js:1:2" }), true);
  assert.equal(isBrowserExtensionError({ stack: "at g (safari-web-extension://y/b.js:3:4)" }), true);
  assert.equal(isBrowserExtensionError({ filename: "chrome-extension://abc/c.js" }), true);
});

test("isBrowserExtensionError conserva los errores del sitio", () => {
  const own = "Error: x\n    at a (https://canchaya.co/_next/static/chunks/1.js:1:2)";
  assert.equal(isBrowserExtensionError({ stack: own }), false);
  const mixed = `${own}\n    at b (chrome-extension://abc/hook.js:1:1)`;
  assert.equal(isBrowserExtensionError({ stack: mixed }), false);
  assert.equal(isBrowserExtensionError({ stack: undefined }), false);
  assert.equal(isBrowserExtensionError({ stack: "Error: sin marcos" }), false);
  assert.equal(isBrowserExtensionError({ filename: "https://canchaya.co/_next/static/a.js" }), false);
});
