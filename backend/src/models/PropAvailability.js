import mongoose from "mongoose";

const propAvailabilitySchema = new mongoose.Schema(
  {
    themeId: { type: mongoose.Schema.Types.ObjectId, ref: "Theme", required: true },
    propKey: { type: String, required: true, trim: true },
    dateKey: { type: String, required: true },
    capacity: { type: Number, required: true, min: 0 },
    reserved: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

propAvailabilitySchema.index({ themeId: 1, propKey: 1, dateKey: 1 }, { unique: true });

export default mongoose.model("PropAvailability", propAvailabilitySchema);
