import mongoose from "mongoose";

const otpChallengeSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    purpose: { type: String, enum: ["mobile_verification"], required: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    sentAt: { type: Date, required: true },
    sendCount: { type: Number, default: 1 },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: true },
);

otpChallengeSchema.index({ userId: 1, purpose: 1 }, { unique: true });
otpChallengeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("OtpChallenge", otpChallengeSchema);
