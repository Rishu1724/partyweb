import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { connectDatabase } from "../config/database.js";
import { seedThemes } from "../data/seedThemes.js";
import mongoose from "mongoose";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

try {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  await connectDatabase();
  await seedThemes();
  console.info("Demo themes and initial prop inventory are up to date.");
} catch (error) {
  console.error("Could not seed demo themes:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
