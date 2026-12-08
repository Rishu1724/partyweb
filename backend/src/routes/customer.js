import { Router } from "express";
import { z } from "zod";
import CustomerAddress from "../models/CustomerAddress.js";
import CustomerComplaint from "../models/CustomerComplaint.js";
import NotificationConsent from "../models/NotificationConsent.js";
import { Booking } from "../models/firestoreModels.js";
import { requireCustomer } from "../middleware/auth.js";
import { normalizeIndianPhone, safeCustomer } from "../utils/customerAuth.js";

const router = Router();
router.use(requireCustomer);

const profileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  whatsAppNumber: z.string().trim().min(10).max(20),
  alternateContact: z.string().trim().max(20).optional().default(""),
  preferredCommunication: z.enum(["whatsapp", "sms", "email", "phone"]),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  whatsappOptIn: z.boolean(),
  emailOptIn: z.boolean().optional().default(false),
  smsOptIn: z.boolean().optional().default(false),
});

const addressSchema = z.object({
  label: z.string().trim().min(1).max(40),
  houseNumber: z.string().trim().min(1).max(100),
  street: z.string().trim().min(1).max(150),
  area: z.string().trim().min(1).max(100),
  landmark: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  postalCode: z
    .string()
    .trim()
    .regex(/^\d{6}$/),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  deliveryInstructions: z.string().trim().max(300).optional().default(""),
  isDefault: z.boolean().optional().default(false),
});

function addressResponse(address) {
  return {
    id: address._id.toString(),
    label: address.label,
    houseNumber: address.houseNumber,
    street: address.street,
    area: address.area,
    landmark: address.landmark,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    latitude: address.latitude,
    longitude: address.longitude,
    deliveryInstructions: address.deliveryInstructions,
    isDefault: address.isDefault,
  };
}

function normalizeOptionalPhone(value, fieldName) {
  if (!value) return "";
  const phone = normalizeIndianPhone(value);
  if (!phone) {
    const error = new Error(`${fieldName} must be a valid Indian mobile number.`);
    error.status = 400;
    throw error;
  }
  return phone;
}

function validAddressId(value) {
  return typeof value === "string" && /^[a-f\d]{24}$/i.test(value);
}

async function setOtherAddressesNotDefault(userId, exceptId) {
  await CustomerAddress.updateMany(
    { userId, ...(exceptId ? { _id: { $ne: exceptId } } : {}) },
    { $set: { isDefault: false } },
  );
}

router.get("/profile", async (req, res) => {
  const consents = await NotificationConsent.find({ userId: req.customer._id }).lean();
  const whatsappConsent = consents.find((consent) => consent.channel === "whatsapp");
  const emailConsent = consents.find((consent) => consent.channel === "email");
  const smsConsent = consents.find((consent) => consent.channel === "sms");
  res.json({
    customer: safeCustomer(req.customer),
    notificationConsents: consents.map(({ channel, optedIn, consentedAt, revokedAt }) => ({
      channel,
      optedIn,
      consentedAt,
      revokedAt,
    })),
    whatsappOptIn: Boolean(whatsappConsent?.optedIn),
    emailOptIn: Boolean(emailConsent?.optedIn),
    smsOptIn: Boolean(smsConsent?.optedIn),
  });
});

router.put("/profile", async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Please check your profile details.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const input = parsed.data;
    const whatsAppNumber = normalizeOptionalPhone(input.whatsAppNumber, "WhatsApp number");
    const alternateContact = normalizeOptionalPhone(input.alternateContact, "Alternate number");
    if (input.whatsappOptIn && !whatsAppNumber)
      return res
        .status(400)
        .json({ message: "Add a WhatsApp number before opting in to WhatsApp updates." });
    req.customer.fullName = input.fullName;
    req.customer.whatsAppNumber = whatsAppNumber;
    req.customer.alternateContact = alternateContact;
    req.customer.preferredCommunication = input.preferredCommunication;
    req.customer.city = input.city;
    req.customer.state = input.state;
    req.customer.profileCompletedAt = new Date();
    await req.customer.save();
    const now = new Date();
    const preferenceMap = {
      whatsapp: input.whatsappOptIn,
      email: input.emailOptIn,
      sms: input.smsOptIn,
    };
    await Promise.all(
      Object.entries(preferenceMap).map(([channel, optedIn]) => {
        const consentUpdate = {
          optedIn,
          revokedAt: optedIn ? null : now,
          source: "customer_profile",
        };
        if (optedIn) consentUpdate.consentedAt = now;
        return NotificationConsent.findOneAndUpdate(
          { userId: req.customer._id, channel },
          { $set: consentUpdate },
          { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true },
        );
      }),
    );
    res.json({
      customer: safeCustomer(req.customer),
      notificationPreferences: preferenceMap,
    });
  } catch (error) {
    next(error);
  }
});

router.get("/addresses", async (req, res, next) => {
  try {
    const addresses = await CustomerAddress.find({ userId: req.customer._id }).sort({
      isDefault: -1,
      updatedAt: -1,
    });
    res.json({ addresses: addresses.map(addressResponse) });
  } catch (error) {
    next(error);
  }
});

router.post("/addresses", async (req, res, next) => {
  try {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Please check your delivery address.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const count = await CustomerAddress.countDocuments({ userId: req.customer._id });
    const isDefault = parsed.data.isDefault || count === 0;
    if (isDefault) await setOtherAddressesNotDefault(req.customer._id);
    const address = await CustomerAddress.create({
      ...parsed.data,
      isDefault,
      userId: req.customer._id,
    });
    res.status(201).json({ address: addressResponse(address) });
  } catch (error) {
    next(error);
  }
});

router.put("/addresses/:id", async (req, res, next) => {
  try {
    if (!validAddressId(req.params.id))
      return res.status(404).json({ message: "Saved address not found." });
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({
        message: "Please check your delivery address.",
        errors: parsed.error.flatten().fieldErrors,
      });
    const address = await CustomerAddress.findOne({
      _id: req.params.id,
      userId: req.customer._id,
    });
    if (!address) return res.status(404).json({ message: "Saved address not found." });
    const isDefault = address.isDefault || parsed.data.isDefault;
    if (isDefault) await setOtherAddressesNotDefault(req.customer._id, address._id);
    Object.assign(address, parsed.data, { isDefault });
    await address.save();
    res.json({ address: addressResponse(address) });
  } catch (error) {
    next(error);
  }
});

router.delete("/addresses/:id", async (req, res, next) => {
  try {
    if (!validAddressId(req.params.id))
      return res.status(404).json({ message: "Saved address not found." });
    const address = await CustomerAddress.findOneAndDelete({
      _id: req.params.id,
      userId: req.customer._id,
    });
    if (!address) return res.status(404).json({ message: "Saved address not found." });
    if (address.isDefault) {
      const replacement = await CustomerAddress.findOne({ userId: req.customer._id }).sort({
        updatedAt: -1,
      });
      if (replacement) {
        replacement.isDefault = true;
        await replacement.save();
      }
    }
    res.sendStatus(204);
  } catch (error) {
    next(error);
  }
});

router.get("/bookings", async (req, res, next) => {
  try {
    const bookings = await Booking.find({ customerId: req.customer._id.toString() })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();
    res.json({
      bookings: bookings.map((booking) => ({
        id: booking._id,
        bookingNumber: booking.bookingNumber,
        theme: booking.theme?.name || booking.themeName || "Rental booking",
        rental: booking.rental,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        charges: booking.charges,
        deposit: booking.deposit,
        createdAt: booking.createdAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

router.post("/complaints", async (req, res, next) => {
  try {
    const parsed = z
      .object({
        bookingId: z.string().max(80).optional().default(""),
        subject: z.string().trim().min(3).max(120),
        message: z.string().trim().min(10).max(3000),
      })
      .safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ message: "Add a subject and describe your concern." });
    const complaint = await CustomerComplaint.create({
      ...parsed.data,
      userId: req.customer._id,
    });
    res.status(201).json({
      complaint: {
        id: complaint._id,
        subject: complaint.subject,
        status: complaint.status,
        createdAt: complaint.createdAt,
      },
    });
  } catch (error) {
    next(error);
  }
});

router.get("/complaints", async (req, res, next) => {
  try {
    const complaints = await CustomerComplaint.find({ userId: req.customer._id })
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();
    res.json({
      complaints: complaints.map((complaint) => ({
        id: complaint._id,
        bookingId: complaint.bookingId,
        subject: complaint.subject,
        message: complaint.message,
        status: complaint.status,
        adminResponse: complaint.adminResponse,
        createdAt: complaint.createdAt,
        resolvedAt: complaint.resolvedAt,
      })),
    });
  } catch (error) {
    next(error);
  }
});

export default router;
