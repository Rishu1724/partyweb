import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { verifyCheckoutSignature, verifyWebhookSignature } from "../src/services/razorpay.js";

const secret = "test-secret";

test("checkout signature accepts the expected Razorpay order/payment pair only", () => {
  const orderId = "order_test123";
  const paymentId = "pay_test456";
  const signature = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex");

  assert.equal(verifyCheckoutSignature(orderId, paymentId, signature, secret), true);
  assert.equal(verifyCheckoutSignature(orderId, "pay_other", signature, secret), false);
  assert.equal(verifyCheckoutSignature(orderId, paymentId, "not-a-signature", secret), false);
});

test("webhook signatures are checked against the exact raw request body", () => {
  const body = Buffer.from('{"event":"payment.captured"}');
  const signature = createHmac("sha256", secret).update(body).digest("hex");

  assert.equal(verifyWebhookSignature(body, signature, secret), true);
  assert.equal(verifyWebhookSignature(Buffer.from(`${body} `), signature, secret), false);
  assert.equal(verifyWebhookSignature(body, signature, ""), false);
});
