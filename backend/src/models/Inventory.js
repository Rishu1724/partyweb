import mongoose from "mongoose";

const inventorySchema = new mongoose.Schema(
  {
    packageId: { type: mongoose.Schema.Types.ObjectId, required: true },
    dateKey: { type: String, required: true },
    capacity: { type: Number, required: true, min: 0 },
    reserved: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

inventorySchema.index({ packageId: 1, dateKey: 1 }, { unique: true });

export default mongoose.model("Inventory", inventorySchema);
