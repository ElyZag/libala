import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { uuidPattern } from "@/lib/invitations";
import { privateMedia } from "@/lib/media";

export async function GET(request: Request, { params }: { params: Promise<{ id: string; asset: string }> }) {
  const { id, asset } = await params;
  const user = await currentUser(request.headers);
  if (!user || !uuidPattern.test(id) || !uuidPattern.test(asset)) return new Response(null, { status: 404 });
  const item = await db.media.findFirst({
    where: { id: asset, weddingId: id, wedding: { ownerId: user.id } }, select: { data: true, mime: true },
  });
  return item ? privateMedia(request, item) : new Response(null, { status: 404 });
}
