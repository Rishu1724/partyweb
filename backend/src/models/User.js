import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    phone: { type: String, unique: true, sparse: true, trim: true },
    fullName: { type: String, default: "", trim: true, maxlength: 100 },
    role: { type: String, enum: ["owner", "staff", "customer"], default: "owner" },
    active: { type: Boolean, default: true },
    mobileVerifiedAt: { type: Date, default: null },
    emailVerifiedAt: { type: Date, default: null },
    whatsAppNumber: { type: String, default: "", trim: true },
    alternateContact: { type: String, default: "", trim: true },
    preferredCommunication: {
      type: String,
      enum: ["whatsapp", "sms", "email", "phone"],
      default: "whatsapp",
    },
    city: { type: String, default: "", trim: true },
    state: { type: String, default: "", trim: true },
    profileCompletedAt: { type: Date, default: null },
    termsAcceptedAt: { type: Date, default: null },
    privacyAcceptedAt: { type: Date, default: null },
    termsVersion: { type: String, default: "" },
    privacyVersion: { type: String, default: "" },
    suspendedAt: { type: Date, default: null },
    suspensionReason: { type: String, default: "", maxlength: 500 },
  },
  { timestamps: true },
);

export default mongoose.model("User", userSchema);
