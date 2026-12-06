import mongoose from "mongoose";

const packageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  rentalPrice: { type: Number, required: true, min: 0 },
  securityDeposit: { type: Number, required: true, min: 0 },
  inventory: { type: Number, required: true, min: 0, default: 1 },
  includedItems: { type: [String], default: [] },
  durationDays: { type: Number, min: 1, default: 1 },
  setupAvailable: { type: Boolean, default: false },
});

const themeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, index: true },
    description: { type: String, required: true },
    coverImage: { type: String, required: true },
    gallery: { type: [String], default: [] },
    guestCapacity: { type: Number, required: true, min: 1 },
    packages: { type: [packageSchema], default: [] },
    featured: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

themeSchema.index({ active: 1, featured: -1, category: 1 });

export default mongoose.model("Theme", themeSchema);
