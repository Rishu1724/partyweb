import { readFile } from "node:fs/promises";
import { basename, extname, join, parse } from "node:path";
import { fileURLToPath } from "node:url";
import { uploadImage } from "../config/cloudinary.js";
import { demoThemes } from "./demoThemes.js";

const demoPhotoDirectory = fileURLToPath(
  new URL("../../../customer-website/public/demo-themes/", import.meta.url),
);

function photoFilename(url) {
  const filename = basename(new URL(url, "http://localhost").pathname);
  if (!filename || extname(filename).toLowerCase() !== ".jpg")
    throw new Error(`Unexpected demo photo path: ${url}`);
  return filename;
}

export async function uploadDemoThemePhotos() {
  const uploadedPhotos = new Map();
  for (const theme of demoThemes) {
    for (const url of [theme.coverImage, ...theme.gallery]) {
      const filename = photoFilename(url);
      if (uploadedPhotos.has(filename)) continue;
      const buffer = await readFile(join(demoPhotoDirectory, filename));
      const result = await uploadImage(buffer, "party-pop/demo-themes", {
        mimeType: "image/jpeg",
        publicId: parse(filename).name,
      });
      uploadedPhotos.set(filename, result);
      console.info(`Uploaded demo photo: ${filename}`);
    }
  }

  return demoThemes.map((theme) => ({
    ...theme,
    coverImage: uploadedPhotos.get(photoFilename(theme.coverImage)).url,
    coverImagePath: uploadedPhotos.get(photoFilename(theme.coverImage)).public_id,
    gallery: theme.gallery.map((url) => uploadedPhotos.get(photoFilename(url)).url),
    galleryPaths: theme.gallery.map((url) => uploadedPhotos.get(photoFilename(url)).public_id),
  }));
}
