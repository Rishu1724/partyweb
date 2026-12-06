import { v2 as cloudinary } from "cloudinary";

const formatsByMimeType = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
};

function configure() {
  const credentials = {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
  };
  if (!credentials.cloud_name || !credentials.api_key || !credentials.api_secret) return false;
  cloudinary.config({
    ...credentials,
  });
  return true;
}

function assertImageBuffer(buffer, mimeType) {
  if (!Object.hasOwn(formatsByMimeType, mimeType)) {
    const error = new Error("Upload a JPG, PNG or WEBP image.");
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
}

export async function uploadImage(
  buffer,
  folder,
  { privateImage = false, mimeType, publicId } = {},
) {
  assertImageBuffer(buffer, mimeType);
  if (!configure()) {
    const error = new Error(
      "Image storage is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.",
    );
    error.status = 503;
    throw error;
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: formatsByMimeType[mimeType],
        ...(publicId ? { public_id: publicId, overwrite: true, unique_filename: false } : {}),
        ...(privateImage ? { type: "authenticated" } : {}),
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({
          ...result,
          url: result.secure_url,
          path: result.public_id,
        });
      },
    );
    stream.end(buffer);
  });
}

export function createPrivateImageUrl(publicId, format) {
  if (!configure()) {
    const error = new Error("Image storage is not configured.");
    error.status = 503;
    throw error;
  }
  return cloudinary.utils.private_download_url(publicId, format, {
    resource_type: "image",
    type: "authenticated",
    expires_at: Math.floor(Date.now() / 1000) + 300,
  });
}

export async function deleteImage(publicId, { privateImage = false } = {}) {
  if (!publicId) return;
  if (!configure()) {
    const error = new Error("Image storage is not configured.");
    error.status = 503;
    throw error;
  }
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    type: privateImage ? "authenticated" : "upload",
    invalidate: true,
  });
  if (!["ok", "not found"].includes(result.result)) {
    throw new Error(`Could not delete Cloudinary image "${publicId}".`);
  }
}
