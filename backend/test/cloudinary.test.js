import test from "node:test";
import assert from "node:assert/strict";
import { uploadImage } from "../src/config/cloudinary.js";

test("Cloudinary uploads reject content that does not match the declared image type", async () => {
  await assert.rejects(
    uploadImage(Buffer.from("not an image"), "party-pop/themes", {
      mimeType: "image/png",
    }),
    (error) => error.status === 400 && error.message.includes("does not match"),
  );
});

test("Cloudinary uploads report missing server credentials without requiring Firebase Storage", async () => {
  const credentials = [
    process.env.CLOUDINARY_CLOUD_NAME,
    process.env.CLOUDINARY_API_KEY,
    process.env.CLOUDINARY_API_SECRET,
  ];
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;
  try {
    await assert.rejects(
      uploadImage(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        "party-pop/themes",
        {
          mimeType: "image/png",
        },
      ),
      (error) => error.status === 503 && error.message.includes("CLOUDINARY"),
    );
  } finally {
    ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"].forEach(
      (key, index) => {
        if (credentials[index] === undefined) delete process.env[key];
        else process.env[key] = credentials[index];
      },
    );
  }
});
