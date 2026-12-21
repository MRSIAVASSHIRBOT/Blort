import test from "node:test";
import assert from "node:assert/strict";
import {
  isValidIranianMobile,
  isValidIranianPostalCode,
  validateCustomer,
  normalizeProductInput
} from "../functions/api/_lib.js";

test("accepts a valid Iranian mobile number", () => {
  assert.equal(isValidIranianMobile("09123456789"), true);
});

test("rejects malformed or international mobile numbers", () => {
  for (const value of ["9123456789", "+989123456789", "0912345678x", ""]) {
    assert.equal(isValidIranianMobile(value), false);
  }
});

test("accepts a ten-digit Iranian postal code", () => {
  assert.equal(isValidIranianPostalCode("1234567890"), true);
});

test("rejects invalid postal codes", () => {
  for (const value of ["123456789", "12345678901", "12345abc90", ""]) {
    assert.equal(isValidIranianPostalCode(value), false);
  }
});

test("requires explicit consent and only essential delivery details", () => {
  const valid = validateCustomer({
    firstName: "سیاوش",
    lastName: "آزمایشی",
    mobile: "09123456789",
    address: "تهران، خیابان نمونه، پلاک ۱",
    postalCode: "1234567890",
    note: "",
    consent: true
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.value.nationalId, undefined);

  const missingConsent = validateCustomer({
    firstName: "سیاوش",
    lastName: "آزمایشی",
    mobile: "09123456789",
    address: "تهران، خیابان نمونه، پلاک ۱",
    postalCode: "1234567890",
    note: "",
    consent: false
  });
  assert.equal(missingConsent.ok, false);
  assert.ok(missingConsent.errors.consent);
});

test("rejects missing delivery address and invalid mobile", () => {
  const result = validateCustomer({
    firstName: "کاربر",
    lastName: "آزمایشی",
    mobile: "123",
    address: "",
    postalCode: "1234567890",
    consent: true
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.mobile);
  assert.ok(result.errors.address);
});

test("normalizes product input without accepting negative price or stock", () => {
  const valid = normalizeProductInput({
    name: "هودی",
    description: "توضیح کوتاه",
    price: 1250000,
    imageUrl: "https://images.example.com/hoodie.webp",
    active: true,
    variants: [{ color: "مشکی", size: "L", stock: 3 }]
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.value.variants[0].stock, 3);

  const invalid = normalizeProductInput({
    name: "هودی",
    description: "",
    price: -1,
    imageUrl: "javascript:alert(1)",
    active: true,
    variants: [{ color: "مشکی", size: "L", stock: -2 }]
  });
  assert.equal(invalid.ok, false);
});
