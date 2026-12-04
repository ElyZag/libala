import { db } from "@/lib/db";
import { tokenPattern, uuidPattern } from "@/lib/invitations";
import { privateMedia } from "@/lib/media";
import { allowAttempt, rateIdentity } from "@/lib/throttle";

export async function GET(request: Request, { params }: { params: Promise<{ token: string; asset: string }> }) {
  const { token, asset } = await params;
  if (!tokenPattern.test(token) || !uuidPattern.test(asset)) return new Response(null, { status: 404 });
  if (!(await allowAttempt("invitation-media", rateIdentity(request.headers), 300))) return new Response(null, { status: 429 });
  const invitation = await db.invitation.findUnique({
    where: { token, revokedAt: null }, select: { wedding: { select: { id: true, coverId: true, audioId: true, music: true } } },
  });
  if (!invitation) return new Response(null, { status: 404 });
  const { id, coverId, audioId, music } = invitation.wedding;
  const media = await db.media.findFirst({
    where: { id: asset, weddingId: id, OR: [{ gallery: true }, { id: coverId ?? "" }, { id: music === "custom" ? audioId ?? "" : "" }] },
    select: { data: true, mime: true },
  });
  return media ? privateMedia(request, media) : new Response(null, { status: 404 });
}
