import { Router } from "express";
import { z } from "zod";
import mongoose from "mongoose";
import { Theme, Booking, isValidDocumentId } from "../models/firestoreModels.js";
import Settings from "../models/Settings.js";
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
import CustomerAddress from "../models/CustomerAddress.js";
import NotificationConsent from "../models/NotificationConsent.js";
import { requireCheckoutReady, requireCustomer } from "../middleware/auth.js";
import {
  confirmCapturedPayment,
  getRazorpayClient,
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from "../services/razorpay.js";
import {
  DEFAULT_SERVICEABLE_POSTAL_CODES,
  isServiceablePostalCode,
} from "../utils/serviceAreas.js";
import { deliveryLocationSchema } from "../utils/deliveryLocation.js";

const router = Router();

const bookingSchema = z.object({
  themeId: z.string().refine(isValidDocumentId),
  packageId: z.string().refine(isValidDocumentId),
  addressId: z.string().refine(isValidDocumentId),
  deliveryLocation: deliveryLocationSchema,
  bookingConfirmed: z.literal(true),
  rental: z.object({
    startDate: z.string().date(),
    endDate: z.string().date(),
    deliveryDate: z.string().date(),
    deliveryTime: z.string().max(40).optional().default(""),
    guests: z.coerce.number().int().min(1).max(200),
    service: z.enum(["delivery", "setup"]),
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
      deliveryCharge: settings?.deliveryCharge ?? 100,
      setupCharge: settings?.setupCharge ?? 500,
      serviceAreaLabel: settings?.serviceAreaLabel || "Kumaraswamy Layout",
      serviceablePostalCodes:
        settings?.serviceablePostalCodes?.length > 0
          ? settings.serviceablePostalCodes
          : DEFAULT_SERVICEABLE_POSTAL_CODES,
    });
  } catch (error) {
    next(error);
  }
});

router.post("/bookings", requireCustomer, requireCheckoutReady, async (req, res, next) => {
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
    const savedAddress = await CustomerAddress.findOne({
      _id: input.addressId,
      userId: req.customer._id,
    }).lean();
    if (!savedAddress)
      return res.status(400).json({ message: "Choose one of your saved delivery addresses." });
    const settings = await Settings.findOne({ key: "business" }).lean();
    const serviceAreas = settings?.serviceAreas || ["Bengaluru"];
    if (!serviceAreas.some((area) => area.toLowerCase() === savedAddress.city.toLowerCase())) {
      return res
        .status(400)
        .json({ message: `We currently deliver in: ${serviceAreas.join(", ")}.` });
    }
    const serviceablePostalCodes =
      settings?.serviceablePostalCodes?.length > 0
        ? settings.serviceablePostalCodes
        : DEFAULT_SERVICEABLE_POSTAL_CODES;
    if (!isServiceablePostalCode(savedAddress.postalCode, serviceablePostalCodes)) {
      const areaLabel = settings?.serviceAreaLabel || "Kumaraswamy Layout";
      return res.status(400).json({
        message: `We currently deliver only to ${areaLabel} (PIN code${serviceablePostalCodes.length === 1 ? "" : "s"} ${serviceablePostalCodes.join(", ")}).`,
      });
    }
    const theme = await Theme.findOne({ _id: input.themeId, active: true });
    if (!theme) return res.status(404).json({ message: "This theme is no longer available." });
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
    const deliveryCharge = settings?.deliveryCharge ?? 100;
    const setupCharge = input.rental.service === "setup" ? (settings?.setupCharge ?? 500) : 0;
    const charges = {
      rental: rentalCharge,
      delivery: deliveryCharge,
      setup: setupCharge,
      deposit: pkg.securityDeposit,
      total: rentalCharge + deliveryCharge + setupCharge + pkg.securityDeposit,
    };
    const whatsappConsent = await NotificationConsent.findOne({
      userId: req.customer._id,
      channel: "whatsapp",
      optedIn: true,
    }).lean();
    const customer = {
      name: req.customer.fullName,
      phone: phoneDigits(req.customer.phone),
      email: req.customer.email,
      whatsAppNumber: req.customer.whatsAppNumber || "",
      alternateContact: req.customer.alternateContact || "",
      preferredCommunication: req.customer.preferredCommunication || "whatsapp",
    };
    const booking = await Booking.create({
      bookingNumber: makeBookingNumber(),
      customerId: req.customer._id.toString(),
      customer,
      whatsappOptIn: Boolean(whatsappConsent && customer.whatsAppNumber),
      theme: theme._id,
      packageId: pkg._id,
      packageName: pkg.name,
      address: {
        line1: savedAddress.houseNumber,
        building: "",
        street: savedAddress.street,
        area: savedAddress.area,
        city: savedAddress.city,
        postalCode: savedAddress.postalCode,
        landmark: savedAddress.landmark || "",
        instructions: savedAddress.deliveryInstructions || "",
      },
      location: {
        ...input.deliveryLocation,
        capturedAt: new Date(),
      },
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

router.post(
  "/bookings/:id/payment/order",
  requireCustomer,
  requireCheckoutReady,
  async (req, res, next) => {
    try {
      if (!isValidDocumentId(req.params.id))
        return res.status(404).json({ message: "Booking not found." });
      const booking = await Booking.findById(req.params.id);
      if (!booking || booking.customerId !== req.customer._id.toString())
        return res.status(404).json({ message: "Booking not found." });
      if (booking.status === "Cancelled")
        return res.status(409).json({ message: "This booking has been cancelled." });
      if (booking.paymentStatus === "Paid")
        return res
          .status(409)
          .json({ message: "Payment for this booking has already been confirmed." });
      if (booking.status !== "Payment Pending" || booking.paymentStatus === "Pending Verification")
        return res.status(409).json({ message: "This booking cannot start a new online payment." });

      const amount = Math.round(booking.charges.total * 100);
      if (!Number.isSafeInteger(amount) || amount <= 0)
        return res.status(400).json({ message: "This booking has an invalid payment amount." });
      const { client, keyId } = getRazorpayClient();
      let order;
      if (booking.payment?.razorpayOrderId) {
        order = await client.orders.fetch(booking.payment.razorpayOrderId);
        if (order.amount !== amount || order.currency !== "INR")
          return res
            .status(409)
            .json({ message: "The saved payment order does not match this booking." });
      } else {
        order = await client.orders.create({
          amount,
          currency: "INR",
          receipt: booking.bookingNumber,
          notes: { bookingId: booking._id, bookingNumber: booking.bookingNumber },
        });
        booking.payment.provider = "razorpay";
        booking.payment.razorpayOrderId = order.id;
        booking.payment.razorpayAmountPaise = amount;
        booking.payment.razorpayCurrency = "INR";
        await booking.save();
      }
      res.json({
        keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        bookingNumber: booking.bookingNumber,
        businessName:
          (await Settings.findOne({ key: "business" }).select("businessName").lean())
            ?.businessName ||
          process.env.BUSINESS_NAME ||
          "Party Pop",
        prefill: {
          name: booking.customer.name,
          email: booking.customer.email || "",
          contact: booking.customer.phone,
        },
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post(
  "/bookings/:id/payment/verify",
  requireCustomer,
  requireCheckoutReady,
  async (req, res, next) => {
    try {
      if (!isValidDocumentId(req.params.id))
        return res.status(404).json({ message: "Booking not found." });
      const parsed = z
        .object({
          razorpay_order_id: z.string().min(1).max(100),
          razorpay_payment_id: z.string().min(1).max(100),
          razorpay_signature: z.string().regex(/^[a-f\d]{64}$/i),
        })
        .safeParse(req.body);
      if (!parsed.success)
        return res.status(400).json({ message: "The Razorpay payment response is incomplete." });

      const booking = await Booking.findById(req.params.id);
      if (!booking || booking.customerId !== req.customer._id.toString())
        return res.status(404).json({ message: "Booking not found." });
      if (parsed.data.razorpay_order_id !== booking.payment?.razorpayOrderId)
        return res
          .status(409)
          .json({ message: "This payment order does not belong to the booking." });
      if (
        !verifyCheckoutSignature(
          parsed.data.razorpay_order_id,
          parsed.data.razorpay_payment_id,
          parsed.data.razorpay_signature,
          process.env.RAZORPAY_KEY_SECRET,
        )
      )
        return res
          .status(400)
          .json({ message: "Razorpay payment signature could not be verified." });

      const result = await confirmCapturedPayment(booking, parsed.data.razorpay_payment_id);
      if (result.newlyPaid && booking.status !== "Cancelled") {
        await sendWhatsAppTemplate(booking, process.env.WHATSAPP_TEMPLATE_PAYMENT_VERIFIED, [
          booking.bookingNumber,
          booking.customer.name,
          booking.theme?.name || "Your theme",
        ]);
      }
      res.json({
        _id: booking._id,
        bookingNumber: booking.bookingNumber,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
      });
    } catch (error) {
      next(error);
    }
  },
);

router.post("/webhooks/razorpay", async (req, res, next) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret)
      return res.status(503).json({ message: "Razorpay webhooks are not configured." });
    const signature = req.get("x-razorpay-signature");
    if (!verifyWebhookSignature(req.body, signature, webhookSecret))
      return res.status(400).json({ message: "Razorpay webhook signature is invalid." });

    let event;
    try {
      event = JSON.parse(req.body.toString("utf8"));
    } catch {
      return res.status(400).json({ message: "Razorpay webhook payload is invalid." });
    }
    if (event.event !== "payment.captured") return res.sendStatus(200);
    const paymentId = event.payload?.payment?.entity?.id;
    const orderId = event.payload?.payment?.entity?.order_id;
    if (!paymentId || !orderId)
      return res.status(400).json({ message: "Payment details are missing." });
    const booking = await Booking.findOne({ "payment.razorpayOrderId": orderId });
    if (!booking) {
      console.error(
        `Captured Razorpay payment ${paymentId} has no matching booking for order ${orderId}.`,
      );
      return res.sendStatus(200);
    }
    const result = await confirmCapturedPayment(booking, paymentId);
    if (result.newlyPaid && booking.status !== "Cancelled") {
      await sendWhatsAppTemplate(booking, process.env.WHATSAPP_TEMPLATE_PAYMENT_VERIFIED, [
        booking.bookingNumber,
        booking.customer.name,
        booking.theme?.name || "Your theme",
      ]);
    }
    res.sendStatus(200);
  } catch (error) {
    next(error);
  }
});

router.get("/bookings/:id", requireCustomer, async (req, res, next) => {
  try {
    if (!isValidDocumentId(req.params.id))
      return res.status(404).json({ message: "Booking not found." });
    const booking = await Booking.findOne({
      _id: req.params.id,
      customerId: req.customer._id.toString(),
    })
      .populate("theme", "name coverImage")
      .lean();
    if (!booking) return res.status(404).json({ message: "Booking not found." });
    res.json({
      _id: booking._id,
      customer: { name: booking.customer.name },
      bookingNumber: booking.bookingNumber,
      theme: booking.theme,
      packageName: booking.packageName,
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
