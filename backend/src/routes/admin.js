import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import Booking from "../models/Booking.js";
import Settings from "../models/Settings.js";
import Theme from "../models/Theme.js";
import User from "../models/User.js";
import AuditLog from "../models/AuditLog.js";
import Inventory from "../models/Inventory.js";
import { requireOwner } from "../middleware/auth.js";
import { imageUpload } from "../middleware/upload.js";
import { createPrivateImageUrl, uploadImage } from "../config/cloudinary.js";
import { getRentalDateKeys } from "../utils/dates.js";
import { releaseDates } from "../services/inventory.js";
import { sendWhatsAppTemplate } from "../services/whatsapp.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});
const phoneDigits = (phone) => phone.replace(/\D/g, "").slice(-10);
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  maxAge: 8 * 60 * 60 * 1000,
  path: "/",
});

router.post("/login", loginLimiter, async (req, res, next) => {
  try {
    const parsed = z
      .object({ email: z.string().email().max(254), password: z.string().min(1).max(200) })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Enter a valid email and password." });
    const user = await User.findOne({ email: parsed.data.email.toLowerCase(), active: true });
    const valid = user && (await bcrypt.compare(parsed.data.password, user.passwordHash));
    if (!valid) return res.status(401).json({ message: "Email or password is incorrect." });
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
      expiresIn: "8h",
      issuer: "party-pop",
    });
    res.cookie("party_owner", token, cookieOptions()).json({ email: user.email, role: user.role });
  } catch (error) {
    next(error);
  }
});

router.post("/logout", (_req, res) => {
  res.clearCookie("party_owner", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
  });
  res.status(204).end();
});

router.get("/me", requireOwner, async (req, res) => {
  const user = await User.findById(req.user.sub).select("email role").lean();
  if (!user) return res.status(401).json({ message: "Owner account is no longer available." });
  res.json(user);
});

router.use(requireOwner);

router.get("/bookings", async (req, res, next) => {
  try {
    const page = Math.max(1, Math.min(10000, Number(req.query.page) || 1));
    const limit = Math.max(1, Math.min(100, Number(req.query.limit) || 50));
    const query = {};
    if (typeof req.query.status === "string" && req.query.status !== "all")
      query.status = req.query.status;
    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const search = req.query.search.trim().slice(0, 100);
      query.$or = [
        { bookingNumber: { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" } },
        {
          "customer.name": { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" },
        },
        { "customer.phone": phoneDigits(search) },
      ];
    }
    const [bookings, total] = await Promise.all([
      Booking.find(query)
        .populate("theme", "name coverImage")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Booking.countDocuments(query),
    ]);
    res.json({ bookings, page, total, pages: Math.ceil(total / limit) });
  } catch (error) {
    next(error);
  }
});

router.get("/bookings/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const booking = await Booking.findById(req.params.id)
      .populate("theme", "name coverImage")
      .lean();
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    const payment = { ...booking.payment };
    delete payment.screenshotPublicId;
    delete payment.screenshotFormat;
    res.json({
      ...booking,
      payment,
      mapsUrl: `https://www.google.com/maps?q=${booking.location.latitude},${booking.location.longitude}`,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/bookings/:id/payment-proof", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Payment proof not found." });
    const booking = await Booking.findById(req.params.id).select(
      "payment.screenshotPublicId payment.screenshotFormat",
    );
    if (!booking?.payment?.screenshotPublicId || !booking.payment.screenshotFormat)
      return res.status(404).json({ message: "No payment proof has been uploaded." });
    res.json({
      url: createPrivateImageUrl(
        booking.payment.screenshotPublicId,
        booking.payment.screenshotFormat,
      ),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/bookings/:id/verify-payment", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const parsed = z.object({ approved: z.boolean() }).safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({ message: "Choose whether to approve or reject the submitted payment." });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    if (!booking.payment.reference)
      return res
        .status(409)
        .json({ message: "The customer has not submitted payment details yet." });
    if (booking.status === "Cancelled")
      return res.status(409).json({ message: "A cancelled booking cannot be payment verified." });
    if (booking.paymentStatus !== "Pending Verification")
      return res.status(409).json({ message: "There is no pending payment submission to verify." });
    booking.paymentStatus = parsed.data.approved ? "Paid" : "Rejected";
    booking.payment.verifiedAt = new Date();
    booking.payment.verifiedBy = req.user.sub;
    if (parsed.data.approved) {
      booking.status = "Booking Confirmed";
      booking.deposit.status = "Collected";
    }
    await booking.save();
    await AuditLog.create({
      actor: req.user.sub,
      action: parsed.data.approved ? "payment.approved" : "payment.rejected",
      booking: booking._id,
      details: { reference: booking.payment.reference },
      ip: req.ip,
    });
    if (parsed.data.approved) {
      await sendWhatsAppTemplate(booking, process.env.WHATSAPP_TEMPLATE_PAYMENT_VERIFIED, [
        booking.bookingNumber,
        booking.customer.name,
        booking.theme?.name || "Your theme",
      ]);
    }
    res.json({
      message: parsed.data.approved
        ? "Payment verified. Booking confirmed."
        : "Payment rejected. The customer may submit corrected details.",
      booking,
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/bookings/:id/status", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const statuses = [
      "Preparing Order",
      "Out for Delivery",
      "Delivered",
      "Rental Active",
      "Return Scheduled",
      "Returned",
      "Inspection Completed",
      "Completed",
      "Cancelled",
    ];
    const parsed = z.object({ status: z.enum(statuses) }).safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Choose a valid next booking status." });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    if (booking.paymentStatus !== "Paid" && parsed.data.status !== "Cancelled")
      return res.status(409).json({ message: "Verify payment before progressing this booking." });
    const previousStatus = booking.status;
    if (previousStatus === "Cancelled" || previousStatus === "Completed")
      return res.status(409).json({ message: "This booking is already closed." });
    if (
      parsed.data.status === "Cancelled" &&
      (booking.paymentStatus === "Paid" || previousStatus !== "Payment Pending")
    ) {
      return res.status(409).json({
        message:
          "Only unpaid bookings can be cancelled here. Follow your manual refund policy for paid bookings.",
      });
    }
    const transitions = {
      "Booking Confirmed": ["Preparing Order"],
      "Preparing Order": ["Out for Delivery"],
      "Out for Delivery": ["Delivered"],
      Delivered: ["Rental Active"],
      "Rental Active": ["Return Scheduled"],
      "Return Scheduled": ["Returned"],
      Returned: ["Inspection Completed"],
      "Inspection Completed": ["Completed"],
      "Deposit Refunded": ["Completed"],
    };
    if (
      parsed.data.status !== "Cancelled" &&
      !transitions[previousStatus]?.includes(parsed.data.status)
    ) {
      return res.status(409).json({
        message: `Cannot move this booking from ${previousStatus} to ${parsed.data.status}.`,
      });
    }
    if (
      parsed.data.status === "Completed" &&
      !["Refunded", "Partially deducted"].includes(booking.deposit.status)
    ) {
      return res
        .status(409)
        .json({ message: "Record the deposit refund before completing this booking." });
    }
    booking.status = parsed.data.status;
    if (parsed.data.status === "Cancelled" && booking.inventoryReserved) {
      const dates = getRentalDateKeys(
        booking.rental.startDate.toISOString().slice(0, 10),
        booking.rental.endDate.toISOString().slice(0, 10),
      );
      await releaseDates(booking.packageId, dates);
      booking.inventoryReserved = false;
    }
    await booking.save();
    await AuditLog.create({
      actor: req.user.sub,
      action: "booking.status_changed",
      booking: booking._id,
      details: { from: previousStatus, to: booking.status },
      ip: req.ip,
    });
    await sendWhatsAppTemplate(booking, process.env.WHATSAPP_TEMPLATE_STATUS_UPDATE, [
      booking.bookingNumber,
      booking.customer.name,
      booking.status,
    ]);
    res.json({ message: "Booking status updated.", booking });
  } catch (error) {
    next(error);
  }
});

router.patch("/bookings/:id/refund", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const parsed = z
      .object({
        refundAmount: z.coerce.number().int().min(0),
        deductionAmount: z.coerce.number().int().min(0),
        deductionReason: z.string().trim().max(300).optional().default(""),
        refundReference: z.string().trim().min(1).max(80),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({ message: "Enter a refund reference and valid refund and deduction amounts." });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    if (booking.status !== "Inspection Completed")
      return res
        .status(409)
        .json({ message: "Complete the return inspection before recording a deposit refund." });
    if (booking.deposit.status === "Refunded" || booking.deposit.status === "Partially deducted")
      return res.status(409).json({ message: "The deposit refund has already been recorded." });
    if (parsed.data.refundAmount + parsed.data.deductionAmount !== booking.charges.deposit)
      return res
        .status(400)
        .json({ message: "Refund plus deduction must equal the collected security deposit." });
    booking.deposit.refundAmount = parsed.data.refundAmount;
    booking.deposit.deductionAmount = parsed.data.deductionAmount;
    booking.deposit.deductionReason = parsed.data.deductionReason;
    booking.deposit.refundReference = parsed.data.refundReference;
    booking.deposit.refundedAt = new Date();
    booking.deposit.status = parsed.data.deductionAmount ? "Partially deducted" : "Refunded";
    booking.status = "Deposit Refunded";
    await booking.save();
    await AuditLog.create({
      actor: req.user.sub,
      action: "deposit.refund_recorded",
      booking: booking._id,
      details: { ...parsed.data },
      ip: req.ip,
    });
    await sendWhatsAppTemplate(booking, process.env.WHATSAPP_TEMPLATE_STATUS_UPDATE, [
      booking.bookingNumber,
      booking.customer.name,
      `Deposit refunded: INR ${parsed.data.refundAmount}`,
    ]);
    res.json({ message: "Deposit refund recorded.", booking });
  } catch (error) {
    next(error);
  }
});

router.get("/settings", async (_req, res, next) => {
  try {
    const settings = await Settings.findOne({ key: "business" }).lean();
    res.json(settings || {});
  } catch (error) {
    next(error);
  }
});

router.put("/settings", async (req, res, next) => {
  try {
    const parsed = z
      .object({
        businessName: z.string().trim().min(2).max(100),
        businessPhone: z.string().trim().max(20).optional().default(""),
        upiId: z.string().trim().max(100).optional().default(""),
        deliveryCharge: z.coerce.number().min(0).max(100000),
        setupCharge: z.coerce.number().min(0).max(100000),
        serviceAreas: z
          .array(z.string().trim().min(2).max(60))
          .max(30)
          .optional()
          .default(["Bengaluru"]),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Check the business settings and try again.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const settings = await Settings.findOneAndUpdate(
      { key: "business" },
      { $set: parsed.data },
      { new: true, upsert: true, runValidators: true },
    );
    await AuditLog.create({
      actor: req.user.sub,
      action: "settings.updated",
      details: { keys: Object.keys(parsed.data) },
      ip: req.ip,
    });
    res.json(settings);
  } catch (error) {
    next(error);
  }
});

router.post("/settings/qr", imageUpload.single("qr"), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ message: "Select a QR code image to upload." });
    const image = await uploadImage(req.file.buffer, "party-pop/payment-qr");
    const settings = await Settings.findOneAndUpdate(
      { key: "business" },
      { $set: { upiQrUrl: image.secure_url } },
      { new: true, upsert: true },
    );
    await AuditLog.create({ actor: req.user.sub, action: "settings.qr_updated", ip: req.ip });
    res.json({ upiQrUrl: settings.upiQrUrl });
  } catch (error) {
    next(error);
  }
});

router.get("/themes", async (_req, res, next) => {
  try {
    res.json(await Theme.find().sort({ name: 1 }).lean());
  } catch (error) {
    next(error);
  }
});

router.patch("/themes/:id/packages/:packageId", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    const parsed = z
      .object({
        rentalPrice: z.coerce.number().min(0).max(1000000),
        securityDeposit: z.coerce.number().min(0).max(1000000),
        inventory: z.coerce.number().int().min(0).max(1000),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Enter valid package price, deposit and inventory." });
    const theme = await Theme.findById(req.params.id);
    const pkg = theme?.packages.id(req.params.packageId);
    if (!pkg) return res.status(404).json({ message: "Package not found." });
    pkg.set(parsed.data);
    await theme.save();
    await Inventory.updateMany(
      { packageId: pkg._id, dateKey: { $gte: new Date().toISOString().slice(0, 10) } },
      { $set: { capacity: parsed.data.inventory } },
    );
    await AuditLog.create({
      actor: req.user.sub,
      action: "package.updated",
      details: { theme: theme._id, package: pkg._id, ...parsed.data },
      ip: req.ip,
    });
    res.json(theme);
  } catch (error) {
    next(error);
  }
});

export default router;
