import { notFound } from "next/navigation";
import { db } from "./db";
import { requireUser } from "./auth";
import { uuidPattern } from "./invitations";

export async function ownedWedding(id: string) {
  const user = await requireUser();
  if (!uuidPattern.test(id)) notFound();
  const wedding = await db.wedding.findUnique({
    where: { id, ownerId: user.id },
    select: { id: true, ownerId: true, timezone: true, weddingDate: true, coverId: true, audioId: true },
  });
  if (!wedding) notFound();
  return wedding;
}

export const dashboardViews = ["faire-part", "evenements", "invites", "reponses", "whatsapp"] as const;
