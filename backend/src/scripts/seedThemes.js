import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import { connectDatabase } from "../config/database.js";
import { seedThemes } from "../data/seedThemes.js";
import { uploadDemoThemePhotos } from "../data/demoThemePhotos.js";
import { getFirebaseAdminApp } from "../config/firebaseAdmin.js";
import mongoose from "mongoose";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

try {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  if (!process.env.FIREBASE_PROJECT_ID)
    throw new Error("FIREBASE_PROJECT_ID is required to seed Firestore themes.");
  getFirebaseAdminApp();
  await connectDatabase();
  const themes = await uploadDemoThemePhotos();
  await seedThemes(themes);
  console.info("Demo themes, Cloudinary photos and initial prop inventory are up to date.");
} catch (error) {
  console.error("Could not seed demo themes:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
