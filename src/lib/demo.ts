import type { Answer, InvitationEventView, InvitationView } from "./invitation-types";
import { builtInTrack, eventKinds } from "./invitation-types";

export const demoLinks = [
  { token: "demo-famille", guest: "Famille Makiese", subtitle: "Mariages coutumier (dot), civil et religieux, réception" },
  { token: "demo-civil", guest: "Amina", subtitle: "Mariage civil et réception" },
] as const;

export const demoPhotos = [
  { src: "/demo/fleurs.webp", alt: "Un bouquet de callas ivoire" },
  { src: "/demo/table.webp", alt: "La table du dîner à la lumière des bougies" },
  { src: "/demo/alliances.webp", alt: "Deux alliances posées sur un tissu vert" },
];

export const demoOgText = "Retrouvez-nous à Kinshasa pour célébrer notre mariage, le 14 août 2027.";

const events: Omit<InvitationEventView, "capacity">[] = [
  { id: "coutumier", kind: "COUTUMIER", label: eventKinds.COUTUMIER, startsAt: "2027-08-13T16:00:00+01:00", venue: "Maison familiale", address: "Avenue de l’OUA, Ngaliema, Kinshasa", landmark: "Rendez-vous dans la cour familiale." },
  { id: "civil", kind: "CIVIL", label: eventKinds.CIVIL, startsAt: "2027-08-14T10:00:00+01:00", venue: "Maison communale de la Gombe", address: "Boulevard du 30 Juin, Gombe, Kinshasa", landmark: "Rendez-vous devant l’entrée principale." },
  { id: "eglise", kind: "RELIGIEUX", label: eventKinds.RELIGIEUX, startsAt: "2027-08-14T15:00:00+01:00", venue: "Paroisse Sainte-Anne", address: "Avenue de la Mission, Gombe, Kinshasa", landmark: "L’entrée se trouve près du clocher." },
  { id: "reception", kind: "RECEPTION", label: eventKinds.RECEPTION, startsAt: "2027-08-14T18:30:00+01:00", venue: "Les Jardins de la Gombe", address: "Avenue du Cercle, Gombe, Kinshasa", landmark: "Suivre les lanternes jusqu’à la terrasse." },
];

export function demoInvitation(token: string): InvitationView | null {
  const isFamily = token === demoLinks[0].token;
  const link = demoLinks.find((item) => item.token === token);
  if (!link) return null;
  return {
    demo: true, guest: link.guest, firstName: "Nadia", secondName: "David", city: "Kinshasa", date: "2027-08-14",
    deadline: null, closed: false, timezone: "Africa/Kinshasa",
    theme: isFamily ? "CLASSIQUE" : "ROMANTIQUE",
    motif: isFamily ? "MONOGRAMME" : "TEXTILE",
    message: "Il y a des moments que l’on garde pour toujours. Pour le nôtre, nous aimerions vous avoir à nos côtés. Retrouvons-nous à Kinshasa, entourés de ceux que nous aimons.",
    cover: { src: "/demo/couple.webp", responsive: true },
    gallery: demoPhotos, audio: builtInTrack("piano"),
    events: events.filter((event) => isFamily || ["civil", "reception"].includes(event.id))
      .map((event) => ({ ...event, capacity: isFamily ? 4 : 1 })),
  };
}

export function restoreDemoAnswers(raw: string | null, events: InvitationEventView[]): Answer[] {
  if (!raw) return [];
  try {
    const answers: Answer[] = JSON.parse(raw);
    const byEvent = new Map(answers.map((answer) => [answer.eventId, answer]));
    return events.flatMap(({ id }) => {
      const answer = byEvent.get(id) ?? (id === "coutumier" ? byEvent.get("dot") : undefined);
      return answer ? [{ ...answer, eventId: id }] : [];
    });
  } catch {
    return [];
  }
}
