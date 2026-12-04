import { db } from "@/lib/db";
import { appUrl } from "@/lib/config";
import { currentUser } from "@/lib/auth";
import { allowAttempt } from "@/lib/throttle";
import { looksLikeMp3, readBytes, resizePhoto } from "@/lib/media";
import { uuidPattern } from "@/lib/invitations";
import { Prisma } from "@prisma/client";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (request.headers.get("origin") !== appUrl()) return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  const { id } = await params;
  const session = await currentUser(request.headers);
  if (!session) return Response.json({ error: "Connectez-vous pour importer un média." }, { status: 401 });
  if (!uuidPattern.test(id)) return new Response(null, { status: 404 });
  const own = await db.wedding.findUnique({ where: { id, ownerId: session.id }, select: { id: true } });
  if (!own) return new Response(null, { status: 404 });
  if (!(await allowAttempt("upload", session.id, 16))) return Response.json({ error: "Trop d’imports simultanés. Réessayez dans une minute." }, { status: 429 });

  const query = new URL(request.url).searchParams;
  const kind = query.get("kind");
  if (kind !== "PHOTO" && kind !== "AUDIO") return Response.json({ error: "Type de média incorrect." }, { status: 400 });
  if (kind === "AUDIO" && query.get("autorise") !== "1") return Response.json({ error: "Confirmez que vous pouvez utiliser cet MP3." }, { status: 400 });
  let name = "";
  try { name = decodeURIComponent(request.headers.get("x-filename") ?? "").trim().slice(0, 110); } catch { /* Use the default name. */ }
  const source = await readBytes(request, (kind === "PHOTO" ? 12 : 16) * 1024 * 1024);
  if (!source) return Response.json({ error: "Fichier vide ou trop volumineux." }, { status: 413 });
  let data: Buffer;
  try {
    if (kind === "AUDIO" && !looksLikeMp3(source)) throw new Error("MP3 incorrect");
    data = kind === "PHOTO" ? await resizePhoto(source) : source;
  } catch {
    return Response.json({ error: kind === "PHOTO" ? "Photo invalide. Choisissez un JPEG, PNG, WebP ou AVIF de 36 mégapixels maximum." : "Le fichier doit être un MP3 lisible." }, { status: 415 });
  }
  try {
    const item = await db.$transaction(async (tx) => {
      if (await tx.media.count({ where: { weddingId: id, kind } }) >= (kind === "PHOTO" ? 18 : 4)) return null;
      return tx.media.create({
        data: { weddingId: id, data: new Uint8Array(data), kind, name: name || (kind === "PHOTO" ? "Une photo du couple" : "Musique personnalisée"),
          gallery: kind === "PHOTO" && query.get("galerie") === "1", mime: kind === "PHOTO" ? "image/webp" : "audio/mpeg" },
        select: { id: true },
      });
    }, { isolationLevel: "Serializable" });
    if (!item) return Response.json({ error: "La médiathèque est pleine pour ce type de fichier." }, { status: 409 });
    return Response.json(item, { status: 201 });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return Response.json({ error: "La médiathèque vient de changer. Réessayez." }, { status: 409 });
    throw error;
  }
}
