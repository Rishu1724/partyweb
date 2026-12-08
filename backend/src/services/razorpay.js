import { createHmac, timingSafeEqual } from "node:crypto";
import Razorpay from "razorpay";

function paymentError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

export function getRazorpayClient() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret)
    throw paymentError("Online payments are not configured. Please contact the business.", 503);
  return { client: new Razorpay({ key_id: keyId, key_secret: keySecret }), keyId };
}

function matchesHexSignature(expected, signature) {
  if (typeof signature !== "string" || !/^[a-f\d]{64}$/i.test(signature)) return false;
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function verifyCheckoutSignature(orderId, paymentId, signature, secret) {
  if (!orderId || !paymentId || !secret) return false;
  const expected = createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest();
  return matchesHexSignature(expected, signature);
}

export function verifyWebhookSignature(rawBody, signature, secret) {
  if (!Buffer.isBuffer(rawBody) || !secret) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  return matchesHexSignature(expected, signature);
}

export async function confirmCapturedPayment(booking, paymentId) {
  if (!booking.payment?.razorpayOrderId || !booking.payment?.razorpayAmountPaise)
    throw paymentError("No matching Razorpay order exists for this booking.", 409);

  const { client } = getRazorpayClient();
  const payment = await client.payments.fetch(paymentId);
  if (
    payment.status !== "captured" ||
    payment.order_id !== booking.payment.razorpayOrderId ||
    payment.amount !== booking.payment.razorpayAmountPaise ||
    payment.currency !== "INR"
  ) {
    throw paymentError("Razorpay has not confirmed the expected payment.", 409);
  }

  if (booking.paymentStatus === "Paid") {
    if (booking.payment.razorpayPaymentId === payment.id) return { booking, newlyPaid: false };
    throw paymentError("A different payment has already been recorded for this booking.", 409);
  }

  booking.payment.provider = "razorpay";
  booking.payment.razorpayPaymentId = payment.id;
  booking.payment.verifiedAt = new Date();
  booking.paymentStatus = "Paid";
  booking.deposit.status = "Collected";
  if (booking.status !== "Cancelled") booking.status = "Booking Confirmed";
  else booking.payment.refundRequired = true;
  await booking.save();
  return { booking, newlyPaid: true };
}
