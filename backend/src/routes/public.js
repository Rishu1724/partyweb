import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Theme, Booking, isValidDocumentId } from "../models/firestoreModels.js";
import Settings from "../models/Settings.js";
import { imageUpload } from "../middleware/upload.js";
import { deleteImage, uploadImage } from "../config/cloudinary.js";
import { getRentalDateKeys, getIndiaDateKey } from "../utils/dates.js";
import {
  reserveDates,
  releaseDates,
  reservePackageProps,
  releasePackageProps,
} from "../services/inventory.js";
import Inventory from "../models/Inventory.js";
import PropAvailability from "../models/PropAvailability.js";
import PropInventory from "../models/PropInventory.js";
import { sendWhatsAppTemplate } from "../services/whatsapp.js";

const router = Router();

const bookingSchema = z.object({
  customer: z.object({
    name: z.string().trim().min(2).max(100),
    phone: z
      .string()
      .trim()
      .regex(/^[+\d\s()-]{10,20}$/),
    email: z.string().trim().email().max(254).optional().or(z.literal("")),
  }),
  whatsappOptIn: z.boolean().default(false),
  themeId: z.string().refine(isValidDocumentId),
  packageId: z.string().refine(isValidDocumentId),
  rental: z.object({
    startDate: z.string().date(),
    endDate: z.string().date(),
    deliveryDate: z.string().date(),
    deliveryTime: z.string().max(40).optional().default(""),
    guests: z.coerce.number().int().min(1).max(200),
    service: z.enum(["delivery", "setup", "pickup"]),
  }),
  address: z.object({
    line1: z.string().trim().min(1).max(100),
    building: z.string().trim().max(120).optional().default(""),
    street: z.string().trim().min(1).max(150),
    area: z.string().trim().min(1).max(100),
    city: z.string().trim().min(1).max(80),
    postalCode: z
      .string()
      .trim()
      .regex(/^\d{6}$/),
    landmark: z.string().trim().max(120).optional().default(""),
    instructions: z.string().trim().max(300).optional().default(""),
  }),
  location: z.object({
    latitude: z.coerce.number().min(-90).max(90),
    longitude: z.coerce.number().min(-180).max(180),
  }),
});

const phoneDigits = (phone) => phone.replace(/\D/g, "").slice(-10);
const makeBookingNumber = () =>
  `PP-${Date.now().toString().slice(-8)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

router.get("/themes", async (req, res, next) => {
  try {
    const query = { active: true };
    if (req.query.featured === "true") query.featured = true;
    if (typeof req.query.category === "string" && req.query.category.length <= 60)
      query.category = req.query.category;
    const themes = await Theme.find(query).sort({ featured: -1, name: 1 }).lean();
    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().toLowerCase().slice(0, 80)
        : "";
    res.json(search ? themes.filter((theme) => theme.name.toLowerCase().includes(search)) : themes);
  } catch (error) {
    next(error);
  }
});

router.get("/themes/:id", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    const theme = await Theme.findOne({ _id: req.params.id, active: true }).lean();
    if (!theme) return res.status(404).json({ message: "Theme not found." });
    res.json(theme);
  } catch (error) {
    next(error);
  }
});

router.get("/themes/:id/availability", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Theme not found." });
    const parsed = z
      .object({
        packageId: z.string().refine(isValidDocumentId),
        startDate: z.string().date(),
        endDate: z.string().date(),
      })
      .safeParse(req.query);
    if (!parsed.success)
      return res.status(400).json({ message: "Choose a package and valid rental dates." });
    if (parsed.data.endDate < parsed.data.startDate)
      return res
        .status(400)
        .json({ message: "Return date must be on or after the rental start date." });

    const theme = await Theme.findOne({ _id: req.params.id, active: true }).lean();
    const pkg = theme?.packages.find((item) => item._id.toString() === parsed.data.packageId);
    if (theme?.isDemo)
      return res
        .status(409)
        .json({ message: "Sample themes are for preview and cannot be booked." });
    if (!theme || !pkg || theme.availabilityStatus !== "available")
      return res.status(404).json({ message: "This package is not available." });

    const dateKeys = getRentalDateKeys(parsed.data.startDate, parsed.data.endDate);
    if (dateKeys.length > 30)
      return res.status(400).json({ message: "A single booking can be up to 30 rental days." });
    const packageSlots = await Inventory.find({
      packageId: pkg._id,
      dateKey: { $in: dateKeys },
    }).lean();
    const props = theme.props.filter((prop) => (pkg.includedPropKeys || []).includes(prop.key));
    const propSlots = await PropAvailability.find({
      themeId: theme._id,
      propKey: { $in: props.map((prop) => prop.key) },
      dateKey: { $in: dateKeys },
    }).lean();
    const propInventory = await PropInventory.find({
      themeId: theme._id,
      propKey: { $in: props.map((prop) => prop.key) },
    }).lean();
    const available = dateKeys.every((dateKey) => {
      const packageSlot = packageSlots.find((slot) => slot.dateKey === dateKey);
      if (packageSlot && packageSlot.reserved >= packageSlot.capacity) return false;
      return props.every((prop) => {
        const propSlot = propSlots.find(
          (slot) => slot.propKey === prop.key && slot.dateKey === dateKey,
        );
        const stock = propInventory.find((item) => item.propKey === prop.key);
        const capacity = Math.max(
          0,
          (stock?.total ?? prop.quantity) -
            (stock?.damaged || 0) -
            (stock?.missing || 0) -
            (stock?.rented || 0),
        );
        return (propSlot?.reserved || 0) + prop.quantity <= capacity;
      });
    });
    res.json({ available, dates: dateKeys, package: pkg.name });
  } catch (error) {
    next(error);
  }
});

router.get("/settings/public", async (_req, res, next) => {
  try {
    const settings = await Settings.findOne({ key: "business" }).lean();
    res.json({
      businessName: settings?.businessName || process.env.BUSINESS_NAME || "Party Pop",
      businessPhone: settings?.businessPhone || process.env.BUSINESS_PHONE || "",
      upiId: settings?.upiId || process.env.UPI_ID || "",
      upiQrUrl: settings?.upiQrUrl || "",
      deliveryCharge: settings?.deliveryCharge ?? 100,
      setupCharge: settings?.setupCharge ?? 500,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/bookings", async (req, res, next) => {
  let reserved = [];
  let reservedProps = [];
  let packageId;
  let themeId;
  try {
    const parsed = bookingSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Please check your booking details.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const input = parsed.data;
    if (input.rental.endDate < input.rental.startDate)
      return res
        .status(400)
        .json({ message: "Return date must be on or after the rental start date." });
    if (
      input.rental.deliveryDate < input.rental.startDate ||
      input.rental.deliveryDate > input.rental.endDate
    )
      return res.status(400).json({ message: "Delivery date must be within your rental dates." });
    const today = getIndiaDateKey();
    if (input.rental.startDate < today)
      return res.status(400).json({ message: "Rental start date must be today or later." });
    const settings = await Settings.findOne({ key: "business" }).lean();
    const serviceAreas = settings?.serviceAreas || ["Bengaluru"];
    if (!serviceAreas.some((area) => area.toLowerCase() === input.address.city.toLowerCase())) {
      return res
        .status(400)
        .json({ message: `We currently deliver in: ${serviceAreas.join(", ")}.` });
    }
    const theme = await Theme.findOne({ _id: input.themeId, active: true });
    if (!theme) return res.status(404).json({ message: "This theme is no longer available." });
    if (theme.isDemo)
      return res.status(409).json({
        message:
          "This is a sample theme. The owner must publish a real listing before it can be booked.",
      });
    const pkg = theme.packages.find((item) => item._id === input.packageId);
    if (!pkg)
      return res.status(404).json({ message: "This rental package is no longer available." });
    if (theme.availabilityStatus !== "available")
      return res
        .status(409)
        .json({ message: "This theme is temporarily unavailable for booking." });
    if (input.rental.guests > theme.guestCapacity)
      return res
        .status(400)
        .json({ message: `This theme supports up to ${theme.guestCapacity} guests.` });
    const dateKeys = getRentalDateKeys(input.rental.startDate, input.rental.endDate);
    if (dateKeys.length > 30)
      return res.status(400).json({ message: "A single booking can be up to 30 rental days." });
    packageId = pkg._id;
    themeId = theme._id;
    reserved = await reserveDates(pkg._id, dateKeys, pkg.inventory);
    reservedProps = await reservePackageProps(theme, pkg, dateKeys);
    const days = dateKeys.length;
    const rentalCharge = pkg.rentalPrice * days;
    const deliveryCharge =
      input.rental.service === "pickup" ? 0 : (settings?.deliveryCharge ?? 100);
    const setupCharge = input.rental.service === "setup" ? (settings?.setupCharge ?? 500) : 0;
    const charges = {
      rental: rentalCharge,
      delivery: deliveryCharge,
      setup: setupCharge,
      deposit: pkg.securityDeposit,
      total: rentalCharge + deliveryCharge + setupCharge + pkg.securityDeposit,
    };
    const booking = await Booking.create({
      bookingNumber: makeBookingNumber(),
      ...input,
      customer: { ...input.customer, phone: phoneDigits(input.customer.phone) },
      theme: theme._id,
      packageId: pkg._id,
      packageName: pkg.name,
      rental: {
        ...input.rental,
        startDate: new Date(input.rental.startDate),
        endDate: new Date(input.rental.endDate),
        deliveryDate: new Date(input.rental.deliveryDate),
        days,
      },
      charges,
      reservedProps,
      inventoryReserved: true,
    });
    const templateName = process.env.WHATSAPP_TEMPLATE_BOOKING_RECEIVED;
    await sendWhatsAppTemplate(booking, templateName, [
      booking.bookingNumber,
      booking.customer.name,
      theme.name,
      new Date(booking.rental.deliveryDate).toLocaleDateString("en-IN"),
      `INR ${charges.total}`,
    ]);
    res.status(201).json({
      _id: booking._id,
      bookingNumber: booking.bookingNumber,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      charges,
    });
  } catch (error) {
    if (reserved.length && packageId) await releaseDates(packageId, reserved);
    if (reservedProps.length && themeId) {
      const dateKeys = getRentalDateKeys(req.body?.rental?.startDate, req.body?.rental?.endDate);
      await releasePackageProps(themeId, reservedProps, dateKeys);
    }
    next(error);
  }
});

router.post("/bookings/:id/payment", imageUpload.single("screenshot"), async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const reference = typeof req.body.reference === "string" ? req.body.reference.trim() : "";
    if (!/^[a-zA-Z0-9-]{8,40}$/.test(reference))
      return res.status(400).json({ message: "Enter a valid UPI transaction reference." });
    if (!req.file) return res.status(400).json({ message: "Upload your payment screenshot." });
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    const submittingPhone = typeof req.body.phone === "string" ? phoneDigits(req.body.phone) : "";
    if (!submittingPhone || submittingPhone !== booking.customer.phone)
      return res.status(403).json({
        message: "Use the mobile number entered for this booking to submit payment details.",
      });
    if (booking.status === "Cancelled")
      return res.status(409).json({ message: "This booking has been cancelled." });
    if (booking.paymentStatus === "Paid")
      return res
        .status(409)
        .json({ message: "Payment for this booking has already been verified." });
    const duplicate = await Booking.exists({
      "payment.reference": reference,
      _id: { $ne: booking._id },
    });
    if (duplicate)
      return res.status(409).json({
        message:
          "This payment reference is already linked to another booking. Contact support if this is an error.",
      });
    const image = await uploadImage(req.file.buffer, "party-pop/payment-proofs", {
      privateImage: true,
      mimeType: req.file.mimetype,
    });
    const previousScreenshotPublicId = booking.payment.screenshotPublicId;
    try {
      booking.payment.reference = reference;
      booking.payment.screenshotPath = "";
      booking.payment.screenshotPublicId = image.public_id;
      booking.payment.screenshotFormat = image.format;
      booking.payment.submittedAt = new Date();
      booking.paymentStatus = "Pending Verification";
      booking.status = "Payment Pending";
      await booking.save();
    } catch (error) {
      await deleteImage(image.public_id, { privateImage: true });
      throw error;
    }
    if (previousScreenshotPublicId)
      await deleteImage(previousScreenshotPublicId, { privateImage: true });
    res.json({
      _id: booking._id,
      bookingNumber: booking.bookingNumber,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/bookings/:id", async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const phone = typeof req.query.phone === "string" ? phoneDigits(req.query.phone) : "";
    const booking = await Booking.findOne({ _id: req.params.id, "customer.phone": phone })
      .populate("theme", "name coverImage")
      .lean();
    if (!booking)
      return res
        .status(404)
        .json({ message: "Booking not found. Check the mobile number used at checkout." });
    res.json({
      _id: booking._id,
      customer: { name: booking.customer.name },
      bookingNumber: booking.bookingNumber,
      theme: booking.theme,
      rental: booking.rental,
      status: booking.status,
      paymentStatus: booking.paymentStatus,
      deposit: { status: booking.deposit.status, refundAmount: booking.deposit.refundAmount },
      charges: booking.charges,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/_health", async (_req, res) => {
  const state = mongoose.connection.readyState;
  res.status(state === 1 ? 200 : 503).json({ status: state === 1 ? "ok" : "database unavailable" });
});

export default router;
