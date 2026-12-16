import test from "node:test";
import assert from "node:assert/strict";
import {
  createOpaqueToken,
  canCustomerAuthenticate,
  generateOtp,
  hashOpaqueToken,
  hashOtp,
  normalizeIndianPhone,
  verifyHash,
} from "../src/utils/customerAuth.js";

test("Indian phone normalization accepts local and +91 formats only", () => {
  assert.equal(normalizeIndianPhone("98765 43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91 98765-43210"), "+919876543210");
  assert.equal(normalizeIndianPhone("5123456789"), null);
  assert.equal(normalizeIndianPhone("+1 9876543210"), null);
});

test("customer login does not require email or mobile verification", () => {
  assert.equal(
    canCustomerAuthenticate(
      { active: false, emailVerifiedAt: null, mobileVerifiedAt: null },
      true,
    ),
    true,
  );
  assert.equal(canCustomerAuthenticate({ suspendedAt: new Date() }, true), false);
  assert.equal(canCustomerAuthenticate({ suspendedAt: null }, false), false);
  assert.equal(canCustomerAuthenticate(null, true), false);
});

test("OTP hashes are secret-bound and verified in constant-time helper", () => {
  const previousSecret = process.env.OTP_HASH_SECRET;
  process.env.OTP_HASH_SECRET = "test-otp-pepper-that-is-at-least-32-chars";
  try {
    const hash = hashOtp("customer-id", "012345");
    assert.equal(verifyHash(hash, hashOtp("customer-id", "012345")), true);
    assert.equal(verifyHash(hash, hashOtp("another-customer", "012345")), false);
    assert.equal(verifyHash(hash, hashOtp("customer-id", "543210")), false);
  } finally {
    if (previousSecret === undefined) delete process.env.OTP_HASH_SECRET;
    else process.env.OTP_HASH_SECRET = previousSecret;
  }
});

test("one-time tokens and six-digit OTPs are cryptographically generated", () => {
  const token = createOpaqueToken();
  const otp = generateOtp();
  assert.match(token, /^[A-Za-z\d_-]{43}$/);
  assert.equal(hashOpaqueToken(token).length, 64);
  assert.match(otp, /^\d{6}$/);
});
