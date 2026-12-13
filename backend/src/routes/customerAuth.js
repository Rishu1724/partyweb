import { Router } from "express";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import EmailActionToken from "../models/EmailActionToken.js";
import AuditLog from "../models/AuditLog.js";
import OtpChallenge from "../models/OtpChallenge.js";
import RefreshSession from "../models/RefreshSession.js";
import User from "../models/User.js";
import { requireCustomer } from "../middleware/auth.js";
import { sendPasswordResetEmail, sendVerificationEmail } from "../services/email.js";
import {
  issueCustomerSession,
  clearCustomerCookies,
  clearRegistrationCookie,
  setRegistrationCookie,
} from "../services/customerSessions.js";
import { sendMobileOtp } from "../services/sms.js";
import {
  createOpaqueToken,
  generateOtp,
  hashOpaqueToken,
  hashOtp,
  hasVerifiedContact,
  normalizeIndianPhone,
  safeCustomer,
  verifyHash,
} from "../utils/customerAuth.js";

const router = Router();
const emailSchema = z.string().trim().email().max(254);
const passwordSchema = z.string().min(12).max(72);
const tokenSchema = z.string().min(32).max(200);
const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many account requests. Try again in 15 minutes." },
});
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Try again in 15 minutes." },
});
const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many verification requests. Try again later." },
});
const dummyPasswordHash = bcrypt.hashSync("Party Pop invalid account password", 12);

const registrationSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(10).max(20),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(72),
    termsAccepted: z.literal(true),
    privacyAccepted: z.literal(true),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

const passwordResetSchema = z
  .object({
    token: tokenSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1).max(72),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });

function registrationUserId(req) {
  const token = req.cookies?.party_registration;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "party-pop",
    });
    return payload.purpose === "registration" ? payload.sub : null;
  } catch {
    return null;
  }
}

async function sendOtpForUser(user) {
  const now = new Date();
  let challenge = await OtpChallenge.findOne({
    userId: user._id,
    purpose: "mobile_verification",
  });
  if (challenge && now - challenge.sentAt < 45_000) {
    const error = new Error("Wait 45 seconds before requesting another code.");
    error.status = 429;
    throw error;
  }
  if (challenge && now - challenge.createdAt < 15 * 60_000 && challenge.sendCount >= 5) {
    const error = new Error("Too many verification codes requested. Try again later.");
    error.status = 429;
    throw error;
  }

  const otp = generateOtp();
  const nextChallenge = {
    codeHash: hashOtp(user._id.toString(), otp),
    expiresAt: new Date(now.getTime() + 5 * 60_000),
    sentAt: now,
    attempts: 0,
    sendCount: challenge ? challenge.sendCount + 1 : 1,
  };
  if (challenge) {
    Object.assign(challenge, nextChallenge);
    await challenge.save();
  } else {
    await OtpChallenge.create({
      userId: user._id,
      purpose: "mobile_verification",
      ...nextChallenge,
    });
  }
  await sendMobileOtp(user.phone, otp);
}

async function createEmailAction(user, purpose, sender) {
  const token = createOpaqueToken();
  const action = await EmailActionToken.create({
    userId: user._id,
    purpose,
    tokenHash: hashOpaqueToken(token),
    expiresAt: new Date(Date.now() + 30 * 60_000),
  });
  await sender(user.email, token);
  return action;
}

async function discardPendingRegistration(user, res) {
  await Promise.all([
    EmailActionToken.deleteMany({ userId: user._id, purpose: "verify_email" }),
    User.deleteOne({
      _id: user._id,
      role: "customer",
      mobileVerifiedAt: null,
      emailVerifiedAt: null,
    }),
  ]);
  clearCustomerCookies(res);
}

async function auditCustomer(req, user, action) {
  await AuditLog.create({
    actor: user._id,
    action,
    ip: req.ip,
  });
}

router.post("/register", registrationLimiter, async (req, res, next) => {
  try {
    if (process.env.POLICIES_FINALIZED !== "true")
      return res.status(503).json({
        message:
          "Registration is temporarily unavailable while the Terms and Privacy Policy are being finalized.",
      });
    const parsed = registrationSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Please check your registration details.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const input = parsed.data;
    if (Buffer.byteLength(input.password, "utf8") > 72)
      return res.status(400).json({ message: "Password must be 72 bytes or fewer." });
    const phone = normalizeIndianPhone(input.phone);
    if (!phone)
      return res.status(400).json({
        message: "Enter a valid Indian mobile number with or without the +91 country code.",
      });
    const email = input.email.toLowerCase();
    const existing = await User.findOne({ $or: [{ email }, { phone }] }).select("_id");
    if (existing)
      return res.status(409).json({
        message: "An account with these details may already exist. Sign in or reset your password.",
      });

    const user = await User.create({
      email,
      phone,
      fullName: input.fullName,
      passwordHash: await bcrypt.hash(input.password, 12),
      role: "customer",
      active: false,
      termsAcceptedAt: new Date(),
      privacyAcceptedAt: new Date(),
      termsVersion: process.env.TERMS_VERSION || "draft-1",
      privacyVersion: process.env.PRIVACY_VERSION || "draft-1",
    });
    setRegistrationCookie(res, user._id);
    try {
      await auditCustomer(req, user, "customer.registered");
    } catch (error) {
      await discardPendingRegistration(user, res);
      throw error;
    }
    try {
      await createEmailAction(user, "verify_email", sendVerificationEmail);
    } catch (error) {
      await discardPendingRegistration(user, res);
      console.error("Registration email delivery failed:", error.message);
      return res.status(error.status || 502).json({
        message: "Email verification could not be sent. Please try again later.",
      });
    }
    res.status(202).json({
      message: "Check your email for a verification link to activate your account.",
    });
  } catch (error) {
    next(error);
  }
});

router.post("/mobile/resend", verificationLimiter, async (req, res, next) => {
  try {
    const userId = registrationUserId(req);
    if (!userId)
      return res.status(401).json({ message: "Restart registration to request a code." });
    const user = await User.findOne({ _id: userId, role: "customer", mobileVerifiedAt: null });
    if (!user) return res.status(409).json({ message: "Mobile verification is already complete." });
    await sendOtpForUser(user);
    res.status(202).json({ message: "If the account is eligible, a new code has been sent." });
  } catch (error) {
    next(error);
  }
});

router.post("/mobile/verify", verificationLimiter, async (req, res, next) => {
  try {
    const userId = registrationUserId(req);
    if (!userId)
      return res.status(401).json({ message: "Restart registration to verify your mobile." });
    const parsed = z.object({ otp: z.string().regex(/^\d{6}$/) }).safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Enter the six-digit verification code." });
    const challenge = await OtpChallenge.findOneAndUpdate(
      {
        userId,
        purpose: "mobile_verification",
        expiresAt: { $gt: new Date() },
        attempts: { $lt: 5 },
      },
      { $inc: { attempts: 1 } },
      { new: true },
    );
    if (!challenge)
      return res
        .status(400)
        .json({ message: "This verification code has expired. Request a new one." });
    const candidateHash = hashOtp(userId, parsed.data.otp);
    if (!verifyHash(challenge.codeHash, candidateHash))
      return res.status(400).json({ message: "The verification code is incorrect." });
    const user = await User.findOneAndUpdate(
      { _id: userId, role: "customer", mobileVerifiedAt: null },
      { $set: { mobileVerifiedAt: new Date(), active: true } },
      { new: true },
    );
    if (!user)
      return res.status(409).json({ message: "Mobile verification could not be completed." });
    await OtpChallenge.deleteOne({ _id: challenge._id });
    await auditCustomer(req, user, "customer.mobile_verified");
    clearCustomerCookies(res);
    await issueCustomerSession(req, res, user);
    res.json({
      message: "Mobile number verified. Complete your profile to continue.",
      customer: safeCustomer(user),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/email/verify", async (req, res, next) => {
  try {
    const parsed = z.object({ token: tokenSchema }).safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "This verification link is invalid." });
    const action = await EmailActionToken.findOneAndUpdate(
      {
        tokenHash: hashOpaqueToken(parsed.data.token),
        purpose: "verify_email",
        usedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { new: false },
    );
    if (!action)
      return res.status(400).json({ message: "This verification link is invalid or expired." });
    const pendingUser = await User.findOne({
      _id: action.userId,
      role: "customer",
      suspendedAt: null,
    });
    if (!pendingUser)
      return res.status(400).json({ message: "This verification link is invalid or expired." });
    const update = { emailVerifiedAt: new Date() };
    if (!pendingUser.mobileVerifiedAt) update.active = true;
    const user = await User.findOneAndUpdate(
      { _id: pendingUser._id, role: "customer", suspendedAt: null },
      { $set: update },
      { new: true },
    );
    if (!user)
      return res.status(400).json({ message: "This verification link is invalid or expired." });
    const isPendingRegistration = registrationUserId(req) === user._id.toString();
    await auditCustomer(req, user, "customer.email_verified");
    if (isPendingRegistration) {
      clearRegistrationCookie(res);
      await issueCustomerSession(req, res, user);
    }
    res.json({ message: "Email address verified.", customer: safeCustomer(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/email/resend-registration", verificationLimiter, async (req, res, next) => {
  try {
    const userId = registrationUserId(req);
    if (!userId)
      return res
        .status(401)
        .json({ message: "Restart registration to request a verification email." });
    const user = await User.findOne({
      _id: userId,
      role: "customer",
      emailVerifiedAt: null,
      suspendedAt: null,
    });
    if (!user)
      return res.status(202).json({ message: "If eligible, a verification email will be sent." });
    await EmailActionToken.deleteMany({ userId: user._id, purpose: "verify_email" });
    try {
      await createEmailAction(user, "verify_email", sendVerificationEmail);
    } catch (error) {
      await EmailActionToken.deleteMany({ userId: user._id, purpose: "verify_email" });
      return res
        .status(error.status || 502)
        .json({ message: "Email verification could not be sent. Try again later." });
    }
    res.status(202).json({ message: "A new verification link has been sent to your email." });
  } catch (error) {
    next(error);
  }
});

router.post("/email/resend", verificationLimiter, requireCustomer, async (req, res, next) => {
  try {
    if (req.customer.emailVerifiedAt)
      return res.json({ message: "Email address is already verified." });
    await EmailActionToken.deleteMany({ userId: req.customer._id, purpose: "verify_email" });
    try {
      await createEmailAction(req.customer, "verify_email", sendVerificationEmail);
    } catch (error) {
      console.error("Email verification resend failed:", error.message);
      return res
        .status(error.status || 502)
        .json({ message: "Email verification could not be sent. Try again later." });
    }
    res.status(202).json({ message: "A new email verification link has been sent." });
  } catch (error) {
    next(error);
  }
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = z
      .object({ identifier: z.string().trim().min(3).max(254), password: passwordSchema })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Enter your email or mobile number and password." });
    const identifier = parsed.data.identifier;
    const email = identifier.includes("@") ? identifier.toLowerCase() : "";
    const phone = email ? null : normalizeIndianPhone(identifier);
    const user =
      email || phone
        ? await User.findOne({ role: "customer", ...(email ? { email } : { phone }) })
        : null;
    const passwordMatches = await bcrypt.compare(
      parsed.data.password,
      user?.passwordHash || dummyPasswordHash,
    );
    if (!user || !passwordMatches || !user.active || !hasVerifiedContact(user) || user.suspendedAt)
      return res.status(401).json({ message: "Email/mobile number or password is incorrect." });
    await auditCustomer(req, user, "customer.login");
    await issueCustomerSession(req, res, user);
    res.json({ customer: safeCustomer(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/refresh", async (req, res, next) => {
  try {
    const token = req.cookies?.party_customer_refresh;
    if (!token) return res.status(401).json({ message: "Sign in to continue." });
    const session = await RefreshSession.findOneAndUpdate(
      {
        tokenHash: hashOpaqueToken(token),
        revokedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { revokedAt: new Date() } },
      { new: false },
    );
    if (!session) {
      clearCustomerCookies(res);
      return res.status(401).json({ message: "Your session has expired. Sign in again." });
    }
    const user = await User.findOne({
      _id: session.userId,
      role: "customer",
      active: true,
      $or: [{ mobileVerifiedAt: { $type: "date" } }, { emailVerifiedAt: { $type: "date" } }],
      suspendedAt: null,
    });
    if (!user) {
      clearCustomerCookies(res);
      return res
        .status(401)
        .json({ message: "Your session is no longer available. Sign in again." });
    }
    const replacement = await issueCustomerSession(req, res, user);
    await RefreshSession.updateOne({ _id: session._id }, { $set: { replacedBy: replacement._id } });
    res.json({ customer: safeCustomer(user) });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", async (req, res, next) => {
  try {
    const token = req.cookies?.party_customer_refresh;
    if (token) {
      await RefreshSession.updateOne(
        { tokenHash: hashOpaqueToken(token), revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
    const accessToken = req.cookies?.party_customer;
    if (accessToken) {
      try {
        const payload = jwt.verify(accessToken, process.env.JWT_SECRET, { issuer: "party-pop" });
        if (payload.sid)
          await RefreshSession.updateOne(
            { _id: payload.sid, revokedAt: null },
            { $set: { revokedAt: new Date() } },
          );
      } catch {
        // Expired access tokens do not need server-side revocation.
      }
    }
    clearCustomerCookies(res);
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.post("/forgot-password", loginLimiter, async (req, res, next) => {
  try {
    const parsed = z.object({ email: emailSchema }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: "Enter a valid email address." });
    const user = await User.findOne({
      email: parsed.data.email.toLowerCase(),
      role: "customer",
      active: true,
    });
    if (user) {
      await EmailActionToken.deleteMany({ userId: user._id, purpose: "password_reset" });
      try {
        await createEmailAction(user, "password_reset", sendPasswordResetEmail);
      } catch (error) {
        console.error("Password reset email delivery failed:", error.message);
      }
    }
    res.status(202).json({
      message: "If an active account matches that email, password reset instructions will be sent.",
    });
  } catch (error) {
    next(error);
  }
});

router.post("/reset-password", loginLimiter, async (req, res, next) => {
  try {
    const parsed = passwordResetSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Check your password and reset link." });
    if (Buffer.byteLength(parsed.data.password, "utf8") > 72)
      return res.status(400).json({ message: "Password must be 72 bytes or fewer." });
    const action = await EmailActionToken.findOneAndUpdate(
      {
        tokenHash: hashOpaqueToken(parsed.data.token),
        purpose: "password_reset",
        usedAt: null,
        expiresAt: { $gt: new Date() },
      },
      { $set: { usedAt: new Date() } },
      { new: false },
    );
    if (!action) return res.status(400).json({ message: "This reset link is invalid or expired." });
    const user = await User.findOneAndUpdate(
      { _id: action.userId, role: "customer", active: true },
      { $set: { passwordHash: await bcrypt.hash(parsed.data.password, 12) } },
      { new: true },
    );
    if (!user) return res.status(400).json({ message: "This reset link is invalid or expired." });
    await auditCustomer(req, user, "customer.password_reset");
    await RefreshSession.updateMany(
      { userId: user._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    await EmailActionToken.deleteMany({ userId: user._id, purpose: "password_reset" });
    res.json({ message: "Password reset complete. You can now sign in." });
  } catch (error) {
    next(error);
  }
});

router.get("/me", requireCustomer, (req, res) => {
  res.json({ customer: safeCustomer(req.customer) });
});

router.post("/change-password", requireCustomer, async (req, res, next) => {
  try {
    const parsed = z
      .object({ currentPassword: passwordSchema, newPassword: passwordSchema })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Check the current and new password fields." });
    if (Buffer.byteLength(parsed.data.newPassword, "utf8") > 72)
      return res.status(400).json({ message: "Password must be 72 bytes or fewer." });
    if (!(await bcrypt.compare(parsed.data.currentPassword, req.customer.passwordHash)))
      return res.status(400).json({ message: "Current password is incorrect." });
    req.customer.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    await req.customer.save();
    await auditCustomer(req, req.customer, "customer.password_changed");
    await RefreshSession.updateMany(
      { userId: req.customer._id, revokedAt: null },
      { $set: { revokedAt: new Date() } },
    );
    clearCustomerCookies(res);
    res.json({ message: "Password changed. Sign in again on your devices." });
  } catch (error) {
    next(error);
  }
});

export default router;
