import sharp from "sharp";

export async function readBytes(request: Request, max: number) {
  if (Number(request.headers.get("content-length")) > max || !request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return size ? Buffer.concat(chunks, size) : null;
    size += value.length;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
}

export async function resizePhoto(source: Buffer) {
  const image = sharp(source, { limitInputPixels: 36_000_000 });
  const { format, pages } = await image.metadata();
  if (!format || !["jpeg", "png", "webp", "avif", "heif"].includes(format) || (pages ?? 1) > 1) throw new Error("Format incorrect");
  return image.rotate().resize({ width: 1440, height: 1700, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 }).toBuffer();
}

export function looksLikeMp3(bytes: Buffer) {
  const id3 = bytes.toString("ascii", 0, 3) === "ID3";
  const header = id3 && bytes.length > 10
    ? 10 + ((bytes[6] & 127) << 21) + ((bytes[7] & 127) << 14) + ((bytes[8] & 127) << 7) + (bytes[9] & 127) + ((bytes[5] & 16) ? 10 : 0)
    : 0;
  const end = Math.min(bytes.length - 4, header + 2048);
  for (let i = header; i <= end; i++) {
    if (bytes[i] === 255 && (bytes[i + 1] & 230) === 226 && (bytes[i + 2] & 12) !== 12 && (bytes[i + 2] & 240) !== 240) return true;
  }
  return false;
}

export async function cropPhoto(data: Uint8Array, x: number, y: number) {
  const image = sharp(data);
  const { width, height } = await image.metadata();
  const cropWidth = Math.max(1, Math.min(width, Math.round(height * 1200 / 630)));
  const cropHeight = Math.max(1, Math.min(height, Math.round(width * 630 / 1200)));
  return image.extract({
    left: Math.round((width - cropWidth) * x / 100),
    top: Math.round((height - cropHeight) * y / 100),
    width: cropWidth,
    height: cropHeight,
  }).resize(1200, 630, { fit: "fill" }).flatten({ background: "#f8f6ef" })
    .jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}

export function privateMedia(request: Request, media: { data: Uint8Array; mime: string }) {
  const size = media.data.byteLength;
  const headers = new Headers({ "Content-Type": media.mime, "Cache-Control": "private, no-store", "Accept-Ranges": "bytes" });
  const range = request.headers.get("range");
  let start = 0;
  let end = size - 1;
  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match && (match[1] || match[2])) {
      start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
      end = match[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
    }
    if (!match || (!match[1] && !match[2]) || start >= size || start > end) {
      headers.set("Content-Range", "bytes */" + size);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
  }
  headers.set("Content-Length", String(end - start + 1));
  return new Response(new Uint8Array(media.data.subarray(start, end + 1)), { status: range ? 206 : 200, headers });
}
