import mongoose from "mongoose";

const packageSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  rentalPrice: { type: Number, required: true, min: 0 },
  securityDeposit: { type: Number, required: true, min: 0 },
  inventory: { type: Number, required: true, min: 0, default: 1 },
  includedItems: { type: [String], default: [] },
  includedPropKeys: { type: [String], default: [] },
  durationDays: { type: Number, min: 1, default: 1 },
  setupAvailable: { type: Boolean, default: false },
});

const propSchema = new mongoose.Schema({
  key: { type: String, required: true, trim: true },
  name: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 0 },
  unit: { type: String, default: "pieces" },
});

const addOnSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  price: { type: Number, required: true, min: 0 },
});

const themeSchema = new mongoose.Schema(
  {
    themeId: { type: String, unique: true, sparse: true, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    category: { type: String, required: true, index: true },
    description: { type: String, required: true },
    tagline: { type: String, default: "" },
    fullDescription: { type: String, default: "" },
    colorPalette: { type: [String], default: [] },
    coverImage: { type: String, required: true },
    coverImagePath: { type: String, default: "" },
    gallery: { type: [String], default: [] },
    galleryPaths: { type: [String], default: [] },
    guestCapacity: { type: Number, required: true, min: 1 },
    minGuests: { type: Number, default: 1, min: 1 },
    rentalDurationHours: { type: Number, default: 24, min: 1 },
    props: { type: [propSchema], default: [] },
    addOns: { type: [addOnSchema], default: [] },
    packages: { type: [packageSchema], default: [] },
    availabilityStatus: { type: String, enum: ["available", "unavailable"], default: "available" },
    isDemo: { type: Boolean, default: false },
    featured: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);

themeSchema.index({ active: 1, featured: -1, category: 1 });

export default mongoose.model("Theme", themeSchema);
