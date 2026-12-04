"use server";

import { randomUUID } from "node:crypto";
import { EventKind, Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DEFAULT_TIMEZONE, fromLocal, validTimezone } from "@/lib/date";
import { newToken, uuidPattern } from "@/lib/invitations";
import { eventKinds } from "@/lib/invitation-types";
import { ownedWedding } from "@/lib/weddings";
import { approvedWhatsAppPortrait } from "@/lib/whatsapp-preview";

type Result = { error?: string; success?: string };
const clean = (min: number, max: number) => z.string().trim().min(min).max(max);
const date = z.iso.date().transform((value) => new Date(value + "T00:00:00Z"));
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
const timezone = clean(1, 80).refine(validTimezone);
const uuidOrEmpty = z.union([z.literal(""), z.uuid()]);
const basic = z.object({ firstName: clean(1, 45), secondName: clean(1, 45), city: clean(1, 70), weddingDate: date });
const settings = basic.extend({
  timezone, deadline: localDate, message: clean(1, 1300),
  theme: z.enum(["CLASSIQUE", "ROMANTIQUE", "CONTEMPORAIN"]), motif: z.enum(["MONOGRAMME", "TEXTILE"]),
  music: z.enum(["none", "piano", "strings", "custom"]), coverId: uuidOrEmpty, audioId: uuidOrEmpty,
});
const event = z.object({
  eventId: uuidOrEmpty, kind: z.enum(EventKind),
  label: clean(0, 100), startsAt: localDate, venue: clean(1, 130), address: clean(1, 220), landmark: clean(1, 260),
});
const invitation = z.object({
  guest: clean(1, 100), kind: z.enum(["INDIVIDUELLE", "FAMILIALE"]),
  phone: clean(0, 32).transform((value) => value.replace(/[()\s-]/g, "")).refine((value) => !value || /^\+?[1-9]\d{6,14}$/.test(value)),
});
const preview = z.object({
  ogPhotoId: uuidOrEmpty, ogText: clean(1, 220), cropX: z.coerce.number().int().min(0).max(100),
  cropY: z.coerce.number().int().min(0).max(100),
});

const invalid = { error: "Vérifiez les champs du formulaire et réessayez." };
const refresh = (id: string) => revalidatePath("/espace/" + id);

export async function createWedding(_previous: Result, form: FormData): Promise<Result> {
  const user = await requireUser();
  const checked = basic.safeParse(Object.fromEntries(form));
  if (!checked.success) return invalid;
  const { weddingDate } = checked.data;
  const before = new Date(weddingDate);
  before.setUTCDate(before.getUTCDate() - 7);
  const deadline = fromLocal(before.toISOString().slice(0, 10) + "T23:59", DEFAULT_TIMEZONE);
  const created = await db.wedding.create({
    data: { ...checked.data, ownerId: user.id, deadline, message: "Nous aimerions vous avoir à nos côtés pour célébrer notre mariage." },
    select: { id: true },
  });
  redirect("/espace/" + created.id);
}

export async function saveSettings(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const checked = settings.safeParse(Object.fromEntries(form));
  if (!checked.success) return invalid;
  const { deadline, coverId, audioId, ...data } = checked.data;
  const publishPortrait = form.get("publishPortraitOnWhatsApp") === "on";
  if (publishPortrait && !coverId) return { error: "Sélectionnez un portrait avant de l’utiliser dans l’aperçu WhatsApp." };
  let instant: Date;
  try { instant = fromLocal(deadline, data.timezone); } catch { return { error: "Cette heure limite n’existe pas ou est ambiguë dans le fuseau choisi." }; }
  const resources = await db.media.findMany({ where: { weddingId: id, id: { in: [coverId, audioId] } }, select: { id: true, kind: true } });
  if (coverId && !resources.some((item) => item.id === coverId && item.kind === "PHOTO")) return invalid;
  if (audioId && !resources.some((item) => item.id === audioId && item.kind === "AUDIO")) return invalid;
  if (data.music === "custom" && !audioId) return { error: "Importez et sélectionnez un MP3." };
  await db.wedding.update({
    where: { id, ownerId: wedding.ownerId },
    data: {
      ...data, deadline: instant, coverId: coverId || null, audioId: audioId || null, ogVersion: randomUUID(),
      ...approvedWhatsAppPortrait(publishPortrait, coverId, wedding.ogPhotoId),
    },
  });
  refresh(id);
  return { success: publishPortrait ? "Invitation enregistrée. Le portrait est aussi utilisé dans l’aperçu WhatsApp." : "L’invitation a été enregistrée." };
}

export async function saveEvent(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const checked = event.safeParse(Object.fromEntries(form));
  if (!checked.success) return invalid;
  const { eventId, startsAt, label, ...data } = checked.data;
  let instant: Date;
  try { instant = fromLocal(startsAt, wedding.timezone); } catch { return { error: "Cette heure n’existe pas ou est ambiguë dans le fuseau du mariage." }; }
  const payload = { ...data, startsAt: instant, label: label || eventKinds[data.kind] };
  if (eventId) {
    const result = await db.event.updateMany({ where: { id: eventId, weddingId: id, wedding: { ownerId: wedding.ownerId } }, data: payload });
    if (!result.count) return invalid;
  } else {
    try {
      const added = await db.$transaction(async (tx) => {
        if (await tx.event.count({ where: { weddingId: id } }) >= 30) return false;
        await tx.event.create({ data: { ...payload, weddingId: id } });
        return true;
      }, { isolationLevel: "Serializable" });
      if (!added) return { error: "Le programme peut contenir jusqu’à 30 événements." };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "Le programme vient de changer. Réessayez." };
      throw error;
    }
  }
  refresh(id);
  return { success: "Événement enregistré." };
}

export async function deleteEvent(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const eventId = String(form.get("eventId"));
  if (!uuidPattern.test(eventId)) return invalid;
  try {
    const result = await db.event.deleteMany({
      where: { id: eventId, weddingId: id, wedding: { ownerId: wedding.ownerId }, guests: { none: {} } },
    });
    if (!result.count) return { error: "Seul un événement sans invitation attribuée peut être supprimé." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return { error: "Un invité vient d’être ajouté à cet événement." };
    throw error;
  }
  refresh(id);
  return { success: "Événement supprimé." };
}

export async function createInvitation(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const checked = invitation.safeParse(Object.fromEntries(form));
  const selected = z.array(z.uuid()).min(1).max(30).safeParse([...new Set(form.getAll("event"))]);
  if (!checked.success || !selected.success) return { error: "Saisissez le nom et choisissez au moins un événement. Le numéro WhatsApp doit être au format international." };
  const places = selected.data.map((eventId) => ({ eventId, capacity: Number(form.get("capacity-" + eventId)) }));
  if (places.some(({ capacity }) => !Number.isInteger(capacity) || capacity < 1 || capacity > (checked.data.kind === "INDIVIDUELLE" ? 1 : 100))) {
    return { error: "Réservez une place pour une invitation individuelle ou jusqu’à 100 par événement pour une famille." };
  }
  try {
    const created = await db.$transaction(async (tx) => {
      const owned = await tx.event.count({ where: { weddingId: id, wedding: { ownerId: wedding.ownerId }, id: { in: selected.data } } });
      if (owned !== selected.data.length) return false;
      const { guest, kind, phone } = checked.data;
      await tx.invitation.create({ data: { weddingId: id, token: newToken(), guest, kind, phone: phone || null, events: { create: places } } });
      return true;
    }, { isolationLevel: "Serializable" });
    if (!created) return { error: "Un événement ne figure plus dans le programme." };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2003"].includes(error.code)) return { error: "Le programme vient de changer. Réessayez." };
    throw error;
  }
  refresh(id);
  return { success: "Invitation créée. Le lien est prêt à être partagé." };
}

export async function manageLink(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const invitationId = String(form.get("invitationId"));
  const operation = form.get("operation");
  if (!uuidPattern.test(invitationId) || (operation !== "revoke" && operation !== "renew")) return invalid;
  const result = await db.invitation.updateMany({
    where: { id: invitationId, weddingId: id, wedding: { ownerId: wedding.ownerId } },
    data: operation === "renew" ? { token: newToken(), revokedAt: null } : { revokedAt: new Date() },
  });
  if (!result.count) return invalid;
  refresh(id);
  return { success: operation === "renew" ? "Nouveau lien créé. L’ancien lien a été désactivé." : "Lien révoqué." };
}

export async function savePreview(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const checked = preview.safeParse(Object.fromEntries(form));
  if (!checked.success) return invalid;
  const { ogPhotoId, ...data } = checked.data;
  if (ogPhotoId) {
    const item = await db.media.findFirst({ where: { id: ogPhotoId, weddingId: id, kind: "PHOTO" }, select: { id: true } });
    if (!item || form.get("photoConsent") !== "on") return { error: "Confirmez que cette photo peut être visible dans l’aperçu public." };
  }
  await db.wedding.update({
    where: { id, ownerId: wedding.ownerId }, data: { ...data, ogPhotoId: ogPhotoId || null, ogVersion: randomUUID() },
  });
  refresh(id);
  return { success: "Aperçu WhatsApp enregistré." };
}

export async function manageMedia(id: string, _previous: Result, form: FormData): Promise<Result> {
  const wedding = await ownedWedding(id);
  const asset = String(form.get("asset"));
  const operation = form.get("operation");
  if (!uuidPattern.test(asset) || !["delete", "show", "hide"].includes(String(operation))) return invalid;
  const where = { id: asset, weddingId: id, wedding: { ownerId: wedding.ownerId } };
  if (operation === "delete") {
    try {
      const deleted = await db.$transaction(async (tx) => {
        const linked = await tx.wedding.findUnique({
          where: { id, ownerId: wedding.ownerId }, select: { ogPhotoId: true, audioId: true, music: true },
        });
        if (!linked) return false;
        const result = await tx.media.deleteMany({ where });
        if (!result.count) return false;
        await tx.wedding.update({ where: { id, ownerId: wedding.ownerId }, data: {
          ogVersion: linked.ogPhotoId === asset ? randomUUID() : undefined,
          music: linked.audioId === asset && linked.music === "custom" ? "none" : undefined,
        } });
        return true;
      }, { isolationLevel: "Serializable" });
      if (!deleted) return invalid;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return { error: "La médiathèque vient de changer. Réessayez." };
      throw error;
    }
  } else {
    const updated = await db.media.updateMany({ where: { ...where, kind: "PHOTO" }, data: { gallery: operation === "show" } });
    if (!updated.count) return invalid;
  }
  refresh(id);
  return { success: operation === "delete" ? "Média supprimé." : "Galerie actualisée." };
}
