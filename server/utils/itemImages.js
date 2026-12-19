import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

// Item pictures uploaded by admins (the catalog editor). They're saved in
// client/public/images/items/, the folder Vite serves at /images/items/, and
// items.image_file holds just the file name.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ITEM_IMAGES_DIR = path.join(__dirname, "../../client/public/images/items");

// The largest picture accepted. express.raw() in controllers/adminItems.js
// uses the same limit.
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

// The picture types accepted, by Content-Type.
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Works out a picture's type from its first bytes (its "signature"), so a file
// that only claims to be a picture is refused. Returns the file extension to
// save it with ("jpg", "png", "webp"), or null for anything else.
export function detectImageType(bytes) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpg";
  }
  const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && pngSignature.every((byte, i) => bytes[i] === byte)) {
    return "png";
  }
  // WebP: "RIFF", 4 bytes of length, then "WEBP".
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "webp";
  }
  return null;
}

// Saves an uploaded picture for an item and returns its file name, e.g.
// "item-12-1766012345678.jpg". The time in the name makes every upload a new
// file, so browsers never show an old copy of a replaced picture.
export async function saveItemImage(itemId, bytes, extension) {
  const fileName = `item-${itemId}-${Date.now()}.${extension}`;
  await fs.mkdir(ITEM_IMAGES_DIR, { recursive: true });
  await fs.writeFile(path.join(ITEM_IMAGES_DIR, fileName), bytes);
  return fileName;
}

// Uploaded file names look like this. Pictures someone put in the folder by
// hand have other names, and are never deleted by the app.
const UPLOADED_NAME = /^item-\d+-\d+\.(jpg|png|webp)$/;

// Deletes a picture the app uploaded, after it was replaced or removed.
// Any other name is left alone. It never throws: the item has already been
// saved by then, so a file that can't be deleted is only logged.
export async function deleteUploadedImage(fileName) {
  if (!fileName || !UPLOADED_NAME.test(fileName)) return;
  try {
    await fs.unlink(path.join(ITEM_IMAGES_DIR, fileName));
  } catch (err) {
    if (err.code !== "ENOENT") {
      console.error(`Couldn't delete the old picture ${fileName}:`, err);
    }
  }
}
