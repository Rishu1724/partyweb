import { v2 as cloudinary } from "cloudinary";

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

export async function uploadImage(buffer, folder, { privateImage = false } = {}) {
  if (!configure()) {
    const error = new Error(
      "Image storage is not configured. Set the Cloudinary environment variables.",
    );
    error.status = 503;
    throw error;
  }
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
        ...(privateImage ? { type: "authenticated" } : {}),
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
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
