import jwt from "jsonwebtoken";
import RefreshSession from "../models/RefreshSession.js";
import {
  createOpaqueToken,
  customerCookieOptions,
  hashOpaqueToken,
} from "../utils/customerAuth.js";

const ACCESS_COOKIE = "party_customer";
const REFRESH_COOKIE = "party_customer_refresh";
const REGISTRATION_COOKIE = "party_registration";
const accessMaxAge = 10 * 60 * 1000;
const refreshMaxAge = 30 * 24 * 60 * 60 * 1000;

export async function issueCustomerSession(req, res, user) {
  const refreshToken = createOpaqueToken();
  const expiresAt = new Date(Date.now() + refreshMaxAge);
  const session = await RefreshSession.create({
    userId: user._id,
    tokenHash: hashOpaqueToken(refreshToken),
    expiresAt,
    userAgent: String(req.get("user-agent") || "").slice(0, 500),
    ip: String(req.ip || "").slice(0, 100),
  });
  const accessToken = jwt.sign(
    { sub: user._id.toString(), role: "customer", sid: session._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: "10m", issuer: "party-pop" },
  );
  res.cookie(ACCESS_COOKIE, accessToken, customerCookieOptions("/api", accessMaxAge));
  res.cookie(REFRESH_COOKIE, refreshToken, customerCookieOptions("/api/auth", refreshMaxAge));
  return session;
}

export function setRegistrationCookie(res, userId) {
  const token = jwt.sign(
    { sub: userId.toString(), purpose: "registration" },
    process.env.JWT_SECRET,
    { expiresIn: "30m", issuer: "party-pop" },
  );
  res.cookie(REGISTRATION_COOKIE, token, customerCookieOptions("/api/auth", 30 * 60 * 1000));
}

export function clearCustomerCookies(res) {
  for (const [name, path] of [
    [ACCESS_COOKIE, "/api"],
    [REFRESH_COOKIE, "/api/auth"],
    [REGISTRATION_COOKIE, "/api/auth"],
  ]) {
    const options = customerCookieOptions(path, 0);
    delete options.maxAge;
    res.clearCookie(name, options);
  }
}

export function clearRegistrationCookie(res) {
  const options = customerCookieOptions("/api/auth", 0);
  delete options.maxAge;
  res.clearCookie(REGISTRATION_COOKIE, options);
}

export { ACCESS_COOKIE, REFRESH_COOKIE, REGISTRATION_COOKIE, refreshMaxAge };
