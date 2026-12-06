import { applicationDefault, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getStorage } from "firebase-admin/storage";
import { randomUUID } from "node:crypto";

function getBucket() {
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET;
  if (!bucketName) {
    const error = new Error("Image storage is not configured. Set FIREBASE_STORAGE_BUCKET.");
    error.status = 503;
    throw error;
  }

  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          credential: applicationDefault(),
          storageBucket: bucketName,
        });
  return getStorage(app).bucket(bucketName);
}

function fileExtension(mimeType) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
  };
  const extension = extensions[mimeType];
  if (!extension) {
    const error = new Error("Upload a JPG, PNG or WEBP image.");
    error.status = 400;
    throw error;
  }
  return extension;
}

export async function uploadImage(buffer, folder, { privateImage = false, mimeType } = {}) {
  const extension = fileExtension(mimeType);
  if (!["party-pop/themes", "party-pop/payment-qr", "party-pop/payment-proofs"].includes(folder)) {
    const error = new Error("Unsupported image destination.");
    error.status = 400;
    throw error;
  }
  const signatures = {
    "image/jpeg":
      buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff,
    "image/png": buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    "image/webp":
      buffer.length >= 12 &&
      buffer.toString("ascii", 0, 4) === "RIFF" &&
      buffer.toString("ascii", 8, 12) === "WEBP",
  };
  if (!signatures[mimeType]) {
    const error = new Error("The uploaded file does not match its image type.");
    error.status = 400;
    throw error;
  }

  const bucket = getBucket();
  const path = `${folder}/${randomUUID()}.${extension}`;
  const file = bucket.file(path);
  const metadata = {
    contentType: mimeType,
    cacheControl: privateImage ? "private, max-age=300" : "public, max-age=3600",
  };
  if (!privateImage) metadata.metadata = { firebaseStorageDownloadTokens: randomUUID() };

  await file.save(buffer, { resumable: false, metadata });
  const result = { path };
  if (!privateImage) {
    const token = metadata.metadata.firebaseStorageDownloadTokens;
    result.url = `https://firebasestorage.googleapis.com/v0/b/${encodeURIComponent(
      bucket.name,
    )}/o/${encodeURIComponent(path)}?alt=media&token=${token}`;
  }
  return result;
}

export async function createPrivateImageUrl(path) {
  const bucket = getBucket();
  const [url] = await bucket.file(path).getSignedUrl({
    action: "read",
    expires: Date.now() + 5 * 60 * 1000,
  });
  return url;
}

export async function deleteImage(path) {
  if (!path) return;
  await getBucket().file(path).delete({ ignoreNotFound: true });
}
