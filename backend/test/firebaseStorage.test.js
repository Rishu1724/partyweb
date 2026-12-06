import test from "node:test";
import assert from "node:assert/strict";
import { uploadImage } from "../src/config/firebaseStorage.js";

test("Firebase uploads reject data that does not match the declared image type", async () => {
  await assert.rejects(
    uploadImage(Buffer.from("not an image"), "party-pop/themes", {
      mimeType: "image/png",
    }),
    (error) => error.status === 400 && error.message.includes("does not match"),
  );
});

test("Firebase uploads report missing bucket configuration clearly", async () => {
  const bucket = process.env.FIREBASE_STORAGE_BUCKET;
  delete process.env.FIREBASE_STORAGE_BUCKET;
  try {
    await assert.rejects(
      uploadImage(Buffer.from([0xff, 0xd8, 0xff]), "party-pop/themes", { mimeType: "image/jpeg" }),
      (error) => error.status === 503 && error.message.includes("FIREBASE_STORAGE_BUCKET"),
    );
  } finally {
    if (bucket === undefined) delete process.env.FIREBASE_STORAGE_BUCKET;
    else process.env.FIREBASE_STORAGE_BUCKET = bucket;
  }
});
