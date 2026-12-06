import mongoose from "mongoose";

const bookingSchema = new mongoose.Schema(
  {
    bookingNumber: { type: String, unique: true, index: true },
    customer: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, index: true },
      email: { type: String, default: "" },
    },
    whatsappOptIn: { type: Boolean, default: false },
    theme: { type: mongoose.Schema.Types.ObjectId, ref: "Theme", required: true, index: true },
    packageId: { type: mongoose.Schema.Types.ObjectId, required: true },
    packageName: { type: String, required: true },
    rental: {
      startDate: { type: Date, required: true },
      endDate: { type: Date, required: true },
      deliveryDate: { type: Date, required: true },
      deliveryTime: { type: String, default: "" },
      guests: { type: Number, required: true },
      service: { type: String, enum: ["delivery", "setup", "pickup"], required: true },
      days: { type: Number, required: true },
    },
    address: {
      line1: { type: String, required: true },
      building: { type: String, default: "" },
      street: { type: String, required: true },
      area: { type: String, required: true },
      city: { type: String, required: true },
      postalCode: { type: String, required: true },
      landmark: { type: String, default: "" },
      instructions: { type: String, default: "" },
    },
    location: {
      latitude: { type: Number, required: true, min: -90, max: 90 },
      longitude: { type: Number, required: true, min: -180, max: 180 },
    },
    charges: {
      rental: { type: Number, required: true },
      delivery: { type: Number, required: true },
      setup: { type: Number, required: true },
      deposit: { type: Number, required: true },
      total: { type: Number, required: true },
    },
    status: {
      type: String,
      enum: [
        "Booking Submitted",
        "Payment Pending",
        "Payment Verified",
        "Booking Confirmed",
        "Preparing Order",
        "Out for Delivery",
        "Delivered",
        "Rental Active",
        "Return Scheduled",
        "Returned",
        "Inspection Completed",
        "Deposit Refunded",
        "Completed",
        "Cancelled",
      ],
      default: "Payment Pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["Not Submitted", "Pending Verification", "Paid", "Rejected"],
      default: "Not Submitted",
    },
    payment: {
      reference: { type: String, default: "" },
      screenshotPath: { type: String, default: "" },
      screenshotPublicId: { type: String, default: "" },
      screenshotFormat: { type: String, default: "" },
      submittedAt: { type: Date },
      verifiedAt: { type: Date },
      verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    },
    deposit: {
      status: {
        type: String,
        enum: ["Not collected", "Collected", "Refunded", "Partially deducted"],
        default: "Not collected",
      },
      refundAmount: { type: Number, default: 0 },
      deductionAmount: { type: Number, default: 0 },
      deductionReason: { type: String, default: "" },
      refundReference: { type: String, default: "" },
      refundedAt: { type: Date },
    },
    reservedProps: {
      type: [
        new mongoose.Schema(
          {
            propKey: { type: String, required: true },
            quantity: { type: Number, required: true, min: 1 },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    inventoryReserved: { type: Boolean, default: true },
  },
  { timestamps: true },
);

bookingSchema.index({ "rental.startDate": 1, "rental.endDate": 1, theme: 1, packageId: 1 });
bookingSchema.index({ createdAt: -1 });

export default mongoose.model("Booking", bookingSchema);
