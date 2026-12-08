import mongoose from "mongoose";

const notificationConsentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    channel: { type: String, enum: ["whatsapp", "sms", "email"], required: true },
    optedIn: { type: Boolean, required: true },
    consentedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
    source: { type: String, default: "customer_settings", maxlength: 40 },
  },
  { timestamps: true },
);

notificationConsentSchema.index({ userId: 1, channel: 1 }, { unique: true });

export default mongoose.model("NotificationConsent", notificationConsentSchema);
