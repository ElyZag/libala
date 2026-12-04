import { readFile } from "node:fs/promises";
import path from "node:path";
import { db } from "@/lib/db";
import { uuidPattern } from "@/lib/invitations";
import { cropPhoto } from "@/lib/media";

export async function GET(_request: Request, { params }: { params: Promise<{ key: string; version: string }> }) {
  const { key, version } = await params;
  if (!uuidPattern.test(key) || !uuidPattern.test(version)) return new Response(null, { status: 404 });
  const wedding = await db.wedding.findUnique({
    where: { ogKey: key, ogVersion: version },
    select: { id: true, cropX: true, cropY: true, ogPhoto: { select: { weddingId: true, data: true } } },
  });
  if (!wedding) return new Response(null, { status: 404 });
  const photo = wedding.ogPhoto?.weddingId === wedding.id
    ? await cropPhoto(wedding.ogPhoto.data, wedding.cropX, wedding.cropY)
    : await readFile(path.join(process.cwd(), "public", "demo", "carte-libala.jpg"));
  return new Response(new Uint8Array(photo), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600", "Content-Length": String(photo.length) },
  });
}
