import { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "./db";
import type { Answer } from "./invitation-types";

export const answerSchema = z.object({
  answers: z.array(z.object({
    eventId: z.string().min(1).max(40),
    status: z.enum(["OUI", "NON"]),
    seats: z.number().int().min(0).max(100),
  })).min(1).max(30),
});

export class RsvpError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export function validateAnswers(
  answers: Answer[],
  assignments: readonly { id: string; capacity: number }[],
  deadline: Date | null,
  now = new Date(),
) {
  if (deadline && now > deadline) throw new RsvpError("La date limite de réponse est dépassée.", 409);
  const available = new Map(assignments.map((item) => [item.id, item.capacity]));
  if (new Set(answers.map((answer) => answer.eventId)).size !== answers.length) {
    throw new RsvpError("Veuillez donner une seule réponse par événement.");
  }
  for (const answer of answers) {
    const capacity = available.get(answer.eventId);
    if (!capacity) throw new RsvpError("Cet événement ne figure pas dans votre invitation.", 403);
    if (!Number.isInteger(answer.seats) || (answer.status === "OUI" ? answer.seats < 1 || answer.seats > capacity : answer.seats !== 0)) {
      throw new RsvpError("Le nombre de personnes dépasse les places réservées ou ne correspond pas à la réponse.");
    }
  }
}

export async function saveAnswers(token: string, answers: Answer[]) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const invitation = await tx.invitation.findUnique({
          where: { token, revokedAt: null },
          select: { id: true, wedding: { select: { deadline: true } }, events: { select: { eventId: true, capacity: true } } },
        });
        if (!invitation) throw new RsvpError("Ce lien d’invitation est introuvable ou a été remplacé.", 404);
        const now = new Date();
        validateAnswers(answers, invitation.events.map(({ eventId, capacity }) => ({ id: eventId, capacity })), invitation.wedding.deadline, now);
        for (const { eventId, status, seats } of answers) {
          await tx.invitationEvent.update({
            where: { invitationId_eventId: { invitationId: invitation.id, eventId } },
            data: { status, seats, respondedAt: now },
          });
        }
        return tx.invitationEvent.findMany({
          where: { invitationId: invitation.id, status: { not: null } },
          select: { eventId: true, status: true, seats: true },
        });
      }, { isolationLevel: "Serializable" });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") || attempt === 2) throw error;
    }
  }
}
