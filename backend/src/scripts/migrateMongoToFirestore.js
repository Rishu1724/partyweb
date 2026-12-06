import dotenv from "dotenv";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { getFirestore } from "firebase-admin/firestore";
import { connectDatabase } from "../config/database.js";
import { getFirebaseAdminApp } from "../config/firebaseAdmin.js";
import { isValidDocumentId } from "../models/firestoreModels.js";

dotenv.config({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

function convertMongoValue(value) {
  if (value === null || value === undefined || value instanceof Date) return value;
  if (typeof value?.toHexString === "function") return value.toHexString();
  if (Array.isArray(value)) return value.map(convertMongoValue);
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "__proto__")
        .map(([key, child]) => [key, convertMongoValue(child)]),
    );
  }
  return value;
}

async function migrateCollection(sourceName, targetName) {
  const rows = await mongoose.connection.db.collection(sourceName).find({}).toArray();
  const collection = getFirestore(getFirebaseAdminApp()).collection(targetName);
  let batch = getFirestore(getFirebaseAdminApp()).batch();
  let writes = 0;
  for (const row of rows) {
    const id = row._id?.toHexString?.() || String(row._id || "");
    if (!isValidDocumentId(id)) {
      throw new Error(`Cannot migrate ${sourceName} record with a non-ObjectId _id.`);
    }
    const data = convertMongoValue(row);
    delete data._id;
    batch.set(collection.doc(id), data);
    writes += 1;
    if (writes === 500) {
      await batch.commit();
      batch = getFirestore(getFirebaseAdminApp()).batch();
      writes = 0;
    }
  }
  if (writes) await batch.commit();
  console.info(`Migrated ${rows.length} ${sourceName} records to ${targetName}.`);
}

try {
  if (!process.env.MONGODB_URI) throw new Error("MONGODB_URI is required.");
  if (!process.env.FIREBASE_PROJECT_ID)
    throw new Error("FIREBASE_PROJECT_ID is required to migrate to Firestore.");
  await connectDatabase();
  getFirebaseAdminApp();
  await migrateCollection("themes", "themes");
  await migrateCollection("bookings", "bookings");
  console.info(
    "Firestore migration complete. Existing 24-hex Mongo IDs and nested package IDs were preserved.",
  );
} catch (error) {
  console.error("Could not migrate MongoDB themes and bookings to Firestore:", error);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
