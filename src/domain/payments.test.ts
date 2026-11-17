import assert from "node:assert/strict";
import test from "node:test";
import { directPaymentSchema, PAYMENT_REFERENCE_PATTERN } from "./payment-portal-schema";
import {
  isSafeExternalUrl,
  isValidCardNumber,
  isWompiDirectMethod,
  isWompiTokenizationUrl,
  normalizeColombianMobile,
  parseCardExpiry,
  qrImageMimeType,
} from "./payments";

test("isWompiDirectMethod only covers Wompi methods the portal can charge", () => {
  assert.equal(isWompiDirectMethod({ code: "nequi", adapter: "wompi" }), true);
  assert.equal(isWompiDirectMethod({ code: "bancolombia_qr", adapter: "wompi" }), true);
  assert.equal(isWompiDirectMethod({ code: "llave", adapter: "llave" }), false);
  assert.equal(isWompiDirectMethod({ code: "nequi", adapter: "sandbox" }), false);
});

test("isValidCardNumber applies Luhn and length rules", () => {
  assert.equal(isValidCardNumber("4242 4242 4242 4242"), true);
  assert.equal(isValidCardNumber("4242 4242 4242 4241"), false);
  assert.equal(isValidCardNumber("4242"), false);
});

test("parseCardExpiry accepts MM/YY in the future and rejects past or invalid months", () => {
  const now = new Date(2026, 10, 16);
  assert.deepEqual(parseCardExpiry("08/29", now), { month: "08", year: "29" });
  assert.deepEqual(parseCardExpiry("11/26", now), { month: "11", year: "26" });
  assert.equal(parseCardExpiry("10/26", now), null);
  assert.equal(parseCardExpiry("13/30", now), null);
  assert.equal(parseCardExpiry("0830", now)?.month, "08");
});

test("normalizeColombianMobile strips +57 and separators", () => {
  assert.equal(normalizeColombianMobile("+57 300-123 4567"), "3001234567");
});

test("isSafeExternalUrl only allows https", () => {
  assert.equal(isSafeExternalUrl("https://registro.pse.com.co/x"), true);
  assert.equal(isSafeExternalUrl("http://example.com"), false);
  assert.equal(isSafeExternalUrl("javascript:alert(1)"), false);
});

test("isWompiTokenizationUrl only allows Wompi's token endpoints", () => {
  assert.equal(isWompiTokenizationUrl("https://sandbox.wompi.co/v1/tokens/cards"), true);
  assert.equal(isWompiTokenizationUrl("https://production.wompi.co/v1/tokens/cards"), true);
  assert.equal(isWompiTokenizationUrl("https://evil.example/v1/tokens/cards"), false);
});

test("directPaymentSchema requires accepting Wompi terms and rejects raw card numbers", () => {
  assert.equal(directPaymentSchema.safeParse({ methodId: 3, acceptTerms: false }).success, false);
  assert.equal(
    directPaymentSchema.safeParse({ methodId: 3, acceptTerms: true, cardToken: "4242424242424242" })
      .success,
    false,
  );
  assert.equal(
    directPaymentSchema.safeParse({
      methodId: 3,
      acceptTerms: true,
      cardToken: "tok_test_1234_abcd",
      installments: 1,
    }).success,
    true,
  );
});

test("PAYMENT_REFERENCE_PATTERN matches reservation and event references only", () => {
  assert.equal(PAYMENT_REFERENCE_PATTERN.test("RSV-12-a1b2c3d4e5f6"), true);
  assert.equal(PAYMENT_REFERENCE_PATTERN.test("EVT-3-a1b2c3d4e5f6"), true);
  assert.equal(PAYMENT_REFERENCE_PATTERN.test("../../admin"), false);
});

test("qrImageMimeType detects PNG, SVG and JPEG from the base64 header", () => {
  assert.equal(qrImageMimeType("iVBORw0KGgo="), "image/png");
  assert.equal(qrImageMimeType("PHN2ZyB4bWxucz0="), "image/svg+xml");
  assert.equal(qrImageMimeType("/9j/4AAQ"), "image/jpeg");
});
