import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export function normalizeIndianPhone(value) {
  if (typeof value !== "string") return null;
  const digits = value.replace(/\D/g, "");
  const localNumber =
    digits.length === 10
      ? digits
      : digits.length === 12 && digits.startsWith("91")
        ? digits.slice(2)
        : "";
  if (!/^[6-9]\d{9}$/.test(localNumber)) return null;
  return `+91${localNumber}`;
}

export function generateOtp() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtp(userId, otp) {
  const secret = process.env.OTP_HASH_SECRET;
  if (!secret || secret.length < 32) {
    const error = new Error("OTP verification is not configured.");
    error.status = 503;
    throw error;
  }
  return createHmac("sha256", secret).update(`${userId}:${otp}`).digest("hex");
}

export function verifyHash(expectedHex, candidateHex) {
  if (
    typeof expectedHex !== "string" ||
    typeof candidateHex !== "string" ||
    !/^[a-f\d]{64}$/i.test(expectedHex) ||
    !/^[a-f\d]{64}$/i.test(candidateHex)
  ) {
    return false;
  }
  return timingSafeEqual(Buffer.from(expectedHex, "hex"), Buffer.from(candidateHex, "hex"));
}

export function createOpaqueToken() {
  return randomBytes(32).toString("base64url");
}

export function hashOpaqueToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export function customerCookieOptions(path, maxAge) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "strict",
    path,
    maxAge,
  };
}

export function safeCustomer(user) {
  return {
    id: user._id.toString(),
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    mobileVerified: Boolean(user.mobileVerifiedAt),
    emailVerified: Boolean(user.emailVerifiedAt),
    mobileVerifiedAt: user.mobileVerifiedAt,
    emailVerifiedAt: user.emailVerifiedAt,
    profileCompleted: Boolean(user.profileCompletedAt),
    whatsAppNumber: user.whatsAppNumber,
    alternateContact: user.alternateContact,
    preferredCommunication: user.preferredCommunication,
    city: user.city,
    state: user.state,
  };
}

export function canCustomerAuthenticate(user, passwordMatches) {
  return Boolean(user && passwordMatches && !user.suspendedAt);
}
