import mongoose from "mongoose";

const propInventorySchema = new mongoose.Schema(
  {
    themeId: { type: mongoose.Schema.Types.ObjectId, ref: "Theme", required: true },
    propKey: { type: String, required: true, trim: true },
    total: { type: Number, required: true, min: 0 },
    reserved: { type: Number, default: 0, min: 0 },
    rented: { type: Number, default: 0, min: 0 },
    damaged: { type: Number, default: 0, min: 0 },
    missing: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

propInventorySchema.index({ themeId: 1, propKey: 1 }, { unique: true });

export default mongoose.model("PropInventory", propInventorySchema);
