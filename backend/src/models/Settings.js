import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "business" },
    businessName: { type: String, default: "Party Pop" },
    businessPhone: { type: String, default: "" },
    upiId: { type: String, default: "" },
    upiQrUrl: { type: String, default: "" },
    upiQrPath: { type: String, default: "" },
    deliveryCharge: { type: Number, default: 100, min: 0 },
    setupCharge: { type: Number, default: 500, min: 0 },
    serviceAreas: { type: [String], default: ["Bengaluru"] },
  },
  { timestamps: true },
);

export default mongoose.model("Settings", settingsSchema);
