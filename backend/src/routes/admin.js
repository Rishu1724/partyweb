import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import { Booking, Theme, isValidDocumentId } from "../models/firestoreModels.js";
import Settings from "../models/Settings.js";
import User from "../models/User.js";
import AuditLog from "../models/AuditLog.js";
import CustomerComplaint from "../models/CustomerComplaint.js";
import RefreshSession from "../models/RefreshSession.js";
import Inventory from "../models/Inventory.js";
import PropAvailability from "../models/PropAvailability.js";
import PropInventory from "../models/PropInventory.js";
import { requireOwner } from "../middleware/auth.js";
import { imageUpload } from "../middleware/upload.js";
import { createPrivateImageUrl, deleteImage, uploadImage } from "../config/cloudinary.js";
import { getRentalDateKeys } from "../utils/dates.js";
import {
  markPropsRented,
  markPropsReturned,
  releaseDates,
  releasePackageProps,
} from "../services/inventory.js";
import { sendWhatsAppTemplate } from "../services/whatsapp.js";
import { DEFAULT_SERVICEABLE_POSTAL_CODES } from "../utils/serviceAreas.js";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Please wait 15 minutes and try again." },
});
const phoneDigits = (phone) => phone.replace(/\D/g, "").slice(-10);
const cloudinaryImageUrl = z
  .string()
  .url()
  .max(1000)
  .refine((value) => value.startsWith("https://res.cloudinary.com/"));
const slugify = (value) =>
  value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
const themePayloadSchema = z
  .object({
    name: z.string().trim().min(2).max(100),
    category: z.string().trim().min(2).max(60),
    tagline: z.string().trim().max(150).optional().default(""),
    description: z.string().trim().min(10).max(300),
    fullDescription: z.string().trim().max(3000).optional().default(""),
    colorPalette: z.array(z.string().trim().min(2).max(30)).max(12).default([]),
    guestCapacity: z.coerce.number().int().min(1).max(200),
    minGuests: z.coerce.number().int().min(1).max(200).default(1),
    rentalDurationHours: z.coerce.number().int().min(1).max(720).default(24),
    coverImage: z.union([cloudinaryImageUrl, z.literal("")]).default(""),
    gallery: z.array(z.string().url().max(1000)).max(12).default([]),
    props: z
      .array(
        z.object({
          key: z.string().trim().min(1).max(60),
          name: z.string().trim().min(1).max(100),
          quantity: z.coerce.number().int().min(0).max(1000),
          unit: z.string().trim().max(30).optional().default("pieces"),
        }),
      )
      .max(100)
      .default([]),
    addOns: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(100),
          price: z.coerce.number().min(0).max(100000),
        }),
      )
      .max(30)
      .default([]),
    packages: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(60),
          rentalPrice: z.coerce.number().min(0).max(1000000),
          securityDeposit: z.coerce.number().min(0).max(1000000),
          inventory: z.coerce.number().int().min(0).max(1000),
          includedItems: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
          includedPropKeys: z.array(z.string().trim().min(1).max(60)).max(100).default([]),
          durationDays: z.coerce.number().int().min(1).max(30).default(1),
          setupAvailable: z.boolean().default(false),
        }),
      )
      .min(1)
      .max(10),
    availabilityStatus: z.enum(["available", "unavailable"]).default("available"),
    featured: z.boolean().default(false),
    active: z.boolean().default(false),
  })
  .superRefine((theme, context) => {
    if (theme.active && !theme.coverImage) {
      context.addIssue({
        code: "custom",
        path: ["coverImage"],
        message: "Upload a Cloudinary cover image before publishing this theme.",
      });
    }
    const packageNames = theme.packages.map((item) => item.name.toLowerCase());
    if (new Set(packageNames).size !== packageNames.length) {
      context.addIssue({
        code: "custom",
        path: ["packages"],
        message: "Package names must be unique within a theme.",
      });
    }
    for (const [index, pkg] of theme.packages.entries()) {
      if (new Set(pkg.includedPropKeys).size !== pkg.includedPropKeys.length) {
        context.addIssue({
          code: "custom",
          path: ["packages", index, "includedPropKeys"],
          message: "A package cannot include the same prop more than once.",
        });
      }
    }
  });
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

router.get("/customers", async (req, res, next) => {
  try {
    const search =
      typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    const query = { role: "customer" };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      query.$or = [
        { fullName: { $regex: escaped, $options: "i" } },
        { email: { $regex: escaped, $options: "i" } },
        { phone: { $regex: escaped, $options: "i" } },
      ];
    }
    const customers = await User.find(query)
      .select(
        "fullName email phone mobileVerifiedAt emailVerifiedAt profileCompletedAt active suspendedAt suspensionReason createdAt",
      )
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    const bookings = await Booking.find({
      customerId: { $in: customers.map((customer) => customer._id.toString()) },
    })
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    const bookingsByCustomer = new Map();
    for (const booking of bookings) {
      const list = bookingsByCustomer.get(booking.customerId) || [];
      list.push({
        id: booking._id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        total: booking.charges?.total || 0,
        createdAt: booking.createdAt,
      });
      bookingsByCustomer.set(booking.customerId, list);
    }
    res.json({
      customers: customers.map((customer) => ({
        id: customer._id.toString(),
        fullName: customer.fullName,
        email: customer.email,
        phone: customer.phone,
        mobileVerifiedAt: customer.mobileVerifiedAt,
        emailVerifiedAt: customer.emailVerifiedAt,
        profileCompletedAt: customer.profileCompletedAt,
        active: customer.active,
        suspendedAt: customer.suspendedAt,
        suspensionReason: customer.suspensionReason,
        createdAt: customer.createdAt,
        bookings: bookingsByCustomer.get(customer._id.toString()) || [],
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/customers/:id/status", async (req, res, next) => {
  try {
    if (req.user.role !== "owner")
      return res.status(403).json({ message: "Only an owner can change customer account status." });
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Customer not found." });
    const parsed = z
      .object({
        suspended: z.boolean(),
        reason: z.string().trim().max(500).optional().default(""),
      })
      .safeParse(req.body);
    if (!parsed.success || (parsed.data?.suspended && parsed.data.reason.length < 5))
      return res
        .status(400)
        .json({ message: "Provide a clear reason when suspending an account." });
    const customer = await User.findOne({ _id: req.params.id, role: "customer" });
    if (!customer) return res.status(404).json({ message: "Customer not found." });
    customer.suspendedAt = parsed.data.suspended ? new Date() : null;
    customer.suspensionReason = parsed.data.suspended ? parsed.data.reason : "";
    await customer.save();
    if (parsed.data.suspended) {
      await RefreshSession.updateMany(
        { userId: customer._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
      );
    }
    await AuditLog.create({
      actor: req.user.sub,
      action: parsed.data.suspended ? "customer.suspended" : "customer.reinstated",
      details: { customerId: customer._id.toString(), reason: parsed.data.reason },
      ip: req.ip,
    });
    res.json({
      customer: {
        id: customer._id.toString(),
        suspendedAt: customer.suspendedAt,
        suspensionReason: customer.suspensionReason,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/complaints", async (_req, res, next) => {
  try {
    const complaints = await CustomerComplaint.find().sort({ createdAt: -1 }).limit(200).lean();
    const customers = await User.find({
      _id: { $in: [...new Set(complaints.map((item) => item.userId.toString()))] },
    })
      .select("fullName email phone")
      .lean();
    const customerById = new Map(customers.map((item) => [item._id.toString(), item]));
    res.json({
      complaints: complaints.map((item) => {
        const customer = customerById.get(item.userId.toString());
        return {
          id: item._id.toString(),
          bookingId: item.bookingId,
          subject: item.subject,
          message: item.message,
          status: item.status,
          adminResponse: item.adminResponse,
          createdAt: item.createdAt,
          resolvedAt: item.resolvedAt,
          customer: customer
            ? {
                id: customer._id.toString(),
                fullName: customer.fullName,
                email: customer.email,
                phone: customer.phone,
              }
            : null,
        };
      }),
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/complaints/:id", async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(404).json({ message: "Complaint not found." });
    const parsed = z
      .object({
        status: z.enum(["open", "in_review", "resolved"]),
        adminResponse: z.string().trim().max(3000).optional().default(""),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Choose a valid complaint status and response." });
    const complaint = await CustomerComplaint.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          ...parsed.data,
          resolvedAt: parsed.data.status === "resolved" ? new Date() : null,
        },
      },
      { new: true, runValidators: true },
    );
    if (!complaint) return res.status(404).json({ message: "Complaint not found." });
    await AuditLog.create({
      actor: req.user.sub,
      action: "customer.complaint_updated",
      details: { complaintId: complaint._id.toString(), status: complaint.status },
      ip: req.ip,
    });
    res.json({
      complaint: {
        id: complaint._id.toString(),
        status: complaint.status,
        adminResponse: complaint.adminResponse,
        resolvedAt: complaint.resolvedAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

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
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const booking = await Booking.findById(req.params.id)
      .populate("theme", "name coverImage")
      .lean();
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    const payment = { ...booking.payment };
    delete payment.screenshotPath;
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
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Payment proof not found." });
    const booking = await Booking.findById(req.params.id).select(
      "payment.screenshotPath payment.screenshotPublicId payment.screenshotFormat",
    );
    if (!booking) return res.status(404).json({ message: "Payment proof not found." });
    if (!booking.payment.screenshotPublicId || !booking.payment.screenshotFormat)
      return res.status(404).json({ message: "No payment proof has been uploaded." });
    const url = createPrivateImageUrl(
      booking.payment.screenshotPublicId,
      booking.payment.screenshotFormat,
    );
    res.json({ url });
  } catch (error) {
    next(error);
  }
});

router.post("/bookings/:id/verify-payment", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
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
    if (!isValidDocumentId(req.params.id))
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
    const rentalDates = getRentalDateKeys(
      booking.rental.startDate.toISOString().slice(0, 10),
      booking.rental.endDate.toISOString().slice(0, 10),
    );
    if (parsed.data.status === "Delivered") {
      await markPropsRented(booking.theme, booking.reservedProps, rentalDates);
    }
    if (parsed.data.status === "Returned") {
      await markPropsReturned(booking.theme, booking.reservedProps);
      if (booking.inventoryReserved) {
        await releaseDates(booking.packageId, rentalDates);
        booking.inventoryReserved = false;
      }
    }
    booking.status = parsed.data.status;
    if (parsed.data.status === "Cancelled" && booking.inventoryReserved) {
      await releaseDates(booking.packageId, rentalDates);
      await releasePackageProps(booking.theme, booking.reservedProps, rentalDates);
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
    if (!isValidDocumentId(req.params.id))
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
    const settings = await Settings.findOne({ key: "business" })
      .select(
        "businessName businessPhone deliveryCharge setupCharge serviceAreas serviceAreaLabel serviceablePostalCodes",
      )
      .lean();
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
        deliveryCharge: z.coerce.number().min(0).max(100000),
        setupCharge: z.coerce.number().min(0).max(100000),
        serviceAreaLabel: z.string().trim().min(2).max(100).default("Kumaraswamy Layout"),
        serviceablePostalCodes: z
          .array(
            z
              .string()
              .trim()
              .regex(/^\d{6}$/),
          )
          .min(1)
          .max(30)
          .refine((codes) => new Set(codes).size === codes.length, {
            message: "PIN codes must be unique.",
          })
          .default([...DEFAULT_SERVICEABLE_POSTAL_CODES]),
        serviceAreas: z
          .array(z.string().trim().min(2).max(60))
          .min(1)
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

router.get("/themes", async (_req, res, next) => {
  try {
    res.json(await Theme.find().sort({ name: 1 }).lean());
  } catch (error) {
    next(error);
  }
});

router.post("/themes", async (req, res, next) => {
  try {
    const parsed = themePayloadSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Check the theme details and try again.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const propKeys = parsed.data.props.map((prop) => prop.key);
    if (new Set(propKeys).size !== propKeys.length)
      return res.status(400).json({ message: "Prop keys must be unique within a theme." });
    if (
      parsed.data.packages.some((pkg) =>
        pkg.includedPropKeys.some((key) => !propKeys.includes(key)),
      )
    )
      return res
        .status(400)
        .json({ message: "Every package prop key must exist in the theme props list." });
    const slug = slugify(parsed.data.name);
    if (await Theme.exists({ slug }))
      return res.status(409).json({ message: "A theme with this name already exists." });
    const firestoreId = new mongoose.Types.ObjectId().toString();
    const publicThemeId = `CUS-${firestoreId.slice(-8).toUpperCase()}`;
    let theme;
    try {
      theme = await Theme.create({
        ...parsed.data,
        _id: firestoreId,
        themeId: publicThemeId,
        slug,
      });
      for (const prop of theme.props) {
        await PropInventory.create({
          themeId: theme._id,
          propKey: prop.key,
          total: prop.quantity,
        });
      }
      await AuditLog.create({
        actor: req.user.sub,
        action: "theme.created",
        details: { themeId: theme._id, publicThemeId: theme.themeId },
        ip: req.ip,
      });
    } catch (error) {
      try {
        await Theme.deleteById(firestoreId);
        await PropInventory.deleteMany({ themeId: firestoreId });
      } catch (rollbackError) {
        console.error(
          "Theme creation failed and its inventory rollback was incomplete:",
          error,
          rollbackError,
        );
      }
      throw error;
    }
    res.status(201).json(theme);
  } catch (error) {
    next(error);
  }
});

router.put("/themes/:id", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    const parsed = themePayloadSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Check the theme details and try again.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const propKeys = parsed.data.props.map((prop) => prop.key);
    if (new Set(propKeys).size !== propKeys.length)
      return res.status(400).json({ message: "Prop keys must be unique within a theme." });
    if (
      parsed.data.packages.some((pkg) =>
        pkg.includedPropKeys.some((key) => !propKeys.includes(key)),
      )
    )
      return res
        .status(400)
        .json({ message: "Every package prop key must exist in the theme props list." });
    const current = await Theme.findById(req.params.id);
    if (!current) return res.status(404).json({ message: "Theme not found." });
    const duplicate = await Theme.exists({
      slug: slugify(parsed.data.name),
      _id: { $ne: current._id },
    });
    if (duplicate)
      return res.status(409).json({ message: "A theme with this name already exists." });

    for (const nextPackage of parsed.data.packages) {
      const currentPackage = current.packages.find((item) => item.name === nextPackage.name);
      if (!currentPackage) continue;
      const busiestSlot = await Inventory.findOne({ packageId: currentPackage._id })
        .sort({ reserved: -1 })
        .lean();
      if (busiestSlot && busiestSlot.reserved > nextPackage.inventory)
        return res.status(409).json({
          message: `Package inventory for "${nextPackage.name}" cannot be lower than an existing date reservation.`,
        });
    }
    const props = parsed.data.props.map((prop) => {
      const existing = current.props.find((item) => item.key === prop.key);
      return existing ? { ...prop, _id: existing._id } : prop;
    });
    const packages = parsed.data.packages.map((pkg) => {
      const existing = current.packages.find((item) => item.name === pkg.name);
      return existing ? { ...pkg, _id: existing._id } : pkg;
    });
    current.set({
      ...parsed.data,
      slug: slugify(parsed.data.name),
      coverImagePath: parsed.data.coverImage === current.coverImage ? current.coverImagePath : "",
      galleryPaths:
        JSON.stringify(parsed.data.gallery) === JSON.stringify(current.gallery)
          ? current.galleryPaths
          : [],
      props,
      packages,
    });
    await current.save();
    for (const pkg of current.packages) {
      await Inventory.updateMany({ packageId: pkg._id }, { $set: { capacity: pkg.inventory } });
    }

    for (const prop of current.props) {
      await PropInventory.updateOne(
        { themeId: current._id, propKey: prop.key },
        { $setOnInsert: { themeId: current._id, propKey: prop.key, total: prop.quantity } },
        { upsert: true },
      );
    }
    await AuditLog.create({
      actor: req.user.sub,
      action: "theme.updated",
      details: { themeId: current._id },
      ip: req.ip,
    });
    res.json(current);
  } catch (error) {
    next(error);
  }
});

router.delete("/themes/:id", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    const theme = await Theme.findByIdAndUpdate(
      req.params.id,
      { $set: { active: false, availabilityStatus: "unavailable" } },
      { new: true },
    );
    if (!theme) return res.status(404).json({ message: "Theme not found." });
    await AuditLog.create({
      actor: req.user.sub,
      action: "theme.archived",
      details: { themeId: theme._id },
      ip: req.ip,
    });
    res.json({ message: "Theme archived. Existing bookings and inventory history were kept." });
  } catch (error) {
    next(error);
  }
});

router.post("/themes/:id/images", imageUpload.single("image"), async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    if (!req.file) return res.status(400).json({ message: "Select a JPG, PNG or WEBP image." });
    const theme = await Theme.findById(req.params.id);
    if (!theme) return res.status(404).json({ message: "Theme not found." });
    if (req.query.cover !== "true" && theme.gallery.length >= 12)
      return res.status(400).json({ message: "A theme can have up to 12 gallery images." });
    const image = await uploadImage(req.file.buffer, "party-pop/themes", {
      mimeType: req.file.mimetype,
    });
    let replacedPath;
    if (req.query.cover === "true") {
      replacedPath = theme.coverImagePath;
      theme.coverImage = image.url;
      theme.coverImagePath = image.path;
    } else {
      theme.gallery.push(image.url);
      theme.galleryPaths.push(image.path);
    }
    try {
      await theme.save();
    } catch (error) {
      await deleteImage(image.public_id);
      throw error;
    }
    if (replacedPath) await deleteImage(replacedPath);
    await AuditLog.create({
      actor: req.user.sub,
      action: "theme.image_uploaded",
      details: { themeId: theme._id },
      ip: req.ip,
    });
    res.json(theme);
  } catch (error) {
    next(error);
  }
});

router.get("/inventory/props", async (_req, res, next) => {
  try {
    const themes = await Theme.find().select("name themeId props").lean();
    const inventory = await PropInventory.find().lean();
    const result = themes.flatMap((theme) =>
      theme.props.map((prop) => {
        const stock = inventory.find(
          (item) => item.themeId.toString() === theme._id.toString() && item.propKey === prop.key,
        );
        const totals = stock || {
          total: prop.quantity,
          reserved: 0,
          rented: 0,
          damaged: 0,
          missing: 0,
        };
        return {
          themeId: theme._id,
          publicThemeId: theme.themeId,
          themeName: theme.name,
          propKey: prop.key,
          name: prop.name,
          unit: prop.unit,
          ...totals,
          available: Math.max(
            0,
            totals.total - totals.reserved - totals.rented - totals.damaged - totals.missing,
          ),
        };
      }),
    );
    res.json(result);
  } catch (error) {
    next(error);
  }
});

router.put("/themes/:id/props/:propKey/inventory", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    const parsed = z
      .object({
        total: z.coerce.number().int().min(0).max(10000),
        damaged: z.coerce.number().int().min(0).max(10000),
        missing: z.coerce.number().int().min(0).max(10000),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res
        .status(400)
        .json({ message: "Enter valid total, damaged and missing quantities." });
    const stock = await PropInventory.findOne({
      themeId: req.params.id,
      propKey: req.params.propKey,
    });
    if (!stock) return res.status(404).json({ message: "Prop inventory not found." });
    const unavailable = stock.rented + parsed.data.damaged + parsed.data.missing;
    if (parsed.data.total < unavailable)
      return res.status(409).json({
        message: "Total stock cannot be lower than reserved, rented, damaged and missing items.",
      });
    const capacity = parsed.data.total - parsed.data.damaged - parsed.data.missing - stock.rented;
    const busiestSlot = await PropAvailability.findOne({
      themeId: stock.themeId,
      propKey: stock.propKey,
    })
      .sort({ reserved: -1 })
      .lean();
    if (busiestSlot && busiestSlot.reserved > capacity)
      return res
        .status(409)
        .json({ message: "Stock cannot be reduced below a confirmed date reservation." });
    stock.set({ ...parsed.data });
    await stock.save();
    await PropAvailability.updateMany(
      { themeId: stock.themeId, propKey: stock.propKey },
      { $set: { capacity } },
    );
    await AuditLog.create({
      actor: req.user.sub,
      action: "inventory.updated",
      details: { themeId: stock.themeId, propKey: stock.propKey, ...parsed.data },
      ip: req.ip,
    });
    res.json({
      ...stock.toObject(),
      available: stock.total - stock.reserved - stock.rented - stock.damaged - stock.missing,
    });
  } catch (error) {
    next(error);
  }
});

router.patch("/themes/:id/packages/:packageId", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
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
    const pkg = theme?.packages.find((item) => item._id === req.params.packageId);
    if (!pkg) return res.status(404).json({ message: "Package not found." });
    const busiestSlot = await Inventory.findOne({ packageId: pkg._id })
      .sort({ reserved: -1 })
      .lean();
    if (busiestSlot && busiestSlot.reserved > parsed.data.inventory)
      return res.status(409).json({
        message: "Package inventory cannot be lower than an existing date reservation.",
      });
    Object.assign(pkg, parsed.data);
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
