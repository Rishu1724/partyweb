import jwt from "jsonwebtoken";
import RefreshSession from "../models/RefreshSession.js";
import User from "../models/User.js";
import { isAllowedOrigin } from "../utils/origins.js";

export function requireOwner(req, res, next) {
  const token = req.cookies?.party_owner;
  if (!token) return res.status(401).json({ message: "Sign in to continue." });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!["owner", "staff"].includes(payload.role))
      return res.status(403).json({ message: "You don't have permission to do that." });
    req.user = payload;
    next();
  } catch {
    res.clearCookie("party_owner");
    return res.status(401).json({ message: "Your session has expired. Sign in again." });
  }
}

export function requireSameOrigin(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  const origin = req.get("origin");
  if (!origin) return next();
  const allowed = (process.env.CLIENT_ORIGINS || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (isAllowedOrigin(origin, allowed)) return next();
  return res.status(403).json({ message: "Request origin is not allowed." });
}

export async function requireCustomer(req, res, next) {
  const token = req.cookies?.party_customer;
  if (!token) return res.status(401).json({ message: "Sign in to continue." });
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { issuer: "party-pop" });
    if (payload.role !== "customer" || !payload.sid)
      return res.status(403).json({ message: "Customer access is required." });
    const session = await RefreshSession.findOne({
      _id: payload.sid,
      userId: payload.sub,
      revokedAt: null,
      expiresAt: { $gt: new Date() },
    });
    if (!session)
      return res.status(401).json({ message: "Your session has expired. Sign in again." });
    const user = await User.findOne({
      _id: payload.sub,
      role: "customer",
      active: true,
      mobileVerifiedAt: { $type: "date" },
      suspendedAt: null,
    });
    if (!user) return res.status(403).json({ message: "Customer account access is unavailable." });
    req.customer = user;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      res.clearCookie("party_customer", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/api",
      });
      return res.status(401).json({ message: "Your session has expired. Sign in again." });
    }
    next(error);
  }
}

export function requireCheckoutReady(req, res, next) {
  const user = req.customer;
  if (!user?.mobileVerifiedAt)
    return res.status(403).json({ message: "Verify your mobile number before checkout." });
  if (!user.emailVerifiedAt)
    return res.status(403).json({ message: "Verify your email address before checkout." });
  if (!user.profileCompletedAt)
    return res.status(403).json({ message: "Complete your customer profile before checkout." });
  if (!user.termsAcceptedAt || !user.privacyAcceptedAt)
    return res.status(403).json({ message: "Accept the current Terms and Privacy Policy first." });
  next();
}
