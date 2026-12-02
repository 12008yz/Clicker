import sharp from "sharp";
import { rename, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const publicDir = path.join(root, "apps/web/public");
const src = path.join(publicDir, "share-banner.jpg");
const tmp = path.join(publicDir, "share-banner.main.tmp.jpg");
const thumb = path.join(publicDir, "share-banner-thumb.jpg");

const mainSize = 512;
const thumbSize = 320;

await sharp(src)
  .resize(mainSize, mainSize, { fit: "cover" })
  .jpeg({ quality: 85, mozjpeg: true })
  .toFile(tmp);
await sharp(src)
  .resize(thumbSize, thumbSize, { fit: "cover" })
  .jpeg({ quality: 80, mozjpeg: true })
  .toFile(thumb);
await unlink(src);
await rename(tmp, src);

const meta = await sharp(src).metadata();
console.log(
  `share-banner.jpg ${meta.width}x${meta.height}, thumb ${thumbSize}x${thumbSize}`,
);