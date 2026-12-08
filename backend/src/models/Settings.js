import mongoose from "mongoose";
import { DEFAULT_SERVICEABLE_POSTAL_CODES } from "../utils/serviceAreas.js";

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "business" },
    businessName: { type: String, default: "Party Pop" },
    businessPhone: { type: String, default: "" },
    deliveryCharge: { type: Number, default: 100, min: 0 },
    setupCharge: { type: Number, default: 500, min: 0 },
    serviceAreas: { type: [String], default: ["Bengaluru"] },
    serviceAreaLabel: { type: String, default: "Kumaraswamy Layout" },
    serviceablePostalCodes: {
      type: [String],
      default: () => [...DEFAULT_SERVICEABLE_POSTAL_CODES],
    },
  },
  { timestamps: true },
);

export default mongoose.model("Settings", settingsSchema);
