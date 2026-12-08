import mongoose from "mongoose";

const customerComplaintSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    bookingId: { type: String, default: "", maxlength: 80 },
    subject: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 3000 },
    status: { type: String, enum: ["open", "in_review", "resolved"], default: "open" },
    adminResponse: { type: String, default: "", trim: true, maxlength: 3000 },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

customerComplaintSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("CustomerComplaint", customerComplaintSchema);
