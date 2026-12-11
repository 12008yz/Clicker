const MAX_DIM = 2048;
/** До ~4 МБ на диске API + запас под base64 в JSON. */
const TARGET_BYTES = 3_200_000;

/**
 * Сжимает фото с телефона перед upload (base64 раздувает размер на ~33%).
 */
export async function compressBroadcastImageFile(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  let w = bitmap.width;
  let h = bitmap.height;
  const maxSide = Math.max(w, h);
  if (maxSide > MAX_DIM) {
    const scale = MAX_DIM / maxSide;
    w = Math.round(w * scale);
    h = Math.round(h * scale);
  }

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  let quality = 0.9;
  let blob: Blob | null = null;
  for (let i = 0; i < 12; i++) {
    blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (!blob) break;
    if (blob.size <= TARGET_BYTES || quality <= 0.52) break;
    quality -= 0.06;
  }

  if (!blob) {
    if (file.size <= TARGET_BYTES) return file;
    throw new Error("compress_failed");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "broadcast";
  return new File([blob], `${baseName}.jpg`, { type: "image/jpeg" });
}