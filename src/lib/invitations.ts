import { randomBytes } from "node:crypto";
import { cache } from "react";
import { headers } from "next/headers";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { demoInvitation, demoOgText } from "./demo";
import { absolute } from "./config";
import { allowAttempt, rateIdentity } from "./throttle";
import { builtInTrack, type InvitationView } from "./invitation-types";

export const tokenPattern = /^[A-Za-z0-9_-]{43}$/;
export const uuidPattern = /^[a-f0-9-]{36}$/;
export const newToken = () => randomBytes(32).toString("base64url");

export const weddingFields = {
  id: true, firstName: true, secondName: true, city: true, weddingDate: true, timezone: true,
  deadline: true, message: true, theme: true, motif: true, music: true, coverId: true, audioId: true,
  ogKey: true, ogVersion: true, ogText: true,
  media: { where: { gallery: true }, orderBy: { createdAt: "asc" }, select: { id: true, name: true } },
} satisfies Prisma.WeddingSelect;

export const readInvitation = cache(async (token: string) => {
  const demo = demoInvitation(token);
  if (demo) return { view: demo, og: { text: demoOgText, image: absolute("/demo/whatsapp.jpg") } };
  if (!tokenPattern.test(token)) return null;
  if (!(await allowAttempt("invitation-read", rateIdentity(await headers()), 180))) return null;
  const found = await db.invitation.findUnique({
    where: { token, revokedAt: null },
    select: { guest: true, wedding: { select: weddingFields }, events: {
      orderBy: { event: { startsAt: "asc" } }, select: { capacity: true, status: true, seats: true, event: true },
    } },
  });
  if (!found) return null;
  const wedding = found.wedding;
  const mediaPath = (id: string) => "/i/" + token + "/media/" + id;
  const view: InvitationView = {
    demo: false, guest: found.guest, firstName: wedding.firstName, secondName: wedding.secondName, city: wedding.city,
    date: wedding.weddingDate.toISOString().slice(0, 10), deadline: wedding.deadline.toISOString(), closed: Date.now() > +wedding.deadline,
    timezone: wedding.timezone, theme: wedding.theme, motif: wedding.motif, message: wedding.message,
    cover: wedding.coverId ? { src: mediaPath(wedding.coverId) } : null,
    gallery: wedding.media.map((photo) => ({ src: mediaPath(photo.id), alt: photo.name })),
    audio: wedding.music === "custom" && wedding.audioId ? mediaPath(wedding.audioId) : builtInTrack(wedding.music),
    events: found.events.map(({ event, capacity, status, seats }) => ({
      id: event.id, kind: event.kind, label: event.label, startsAt: event.startsAt.toISOString(), capacity,
      venue: event.venue, address: event.address, landmark: event.landmark,
      answer: status ? { eventId: event.id, status, seats: seats ?? 0 } : undefined,
    })),
  };
  return { view, og: { text: wedding.ogText, image: absolute("/og/" + wedding.ogKey + "/" + wedding.ogVersion) } };
});
