import type { EventKind, Motif, RsvpStatus, Theme } from "@prisma/client";

export const eventKinds = {
  DOT: "La dot",
  CIVIL: "Le mariage civil",
  RELIGIEUX: "Le mariage religieux",
  COUTUMIER: "Le mariage coutumier",
  RECEPTION: "La réception",
} satisfies Record<EventKind, string>;

export const themes = {
  CLASSIQUE: "Ivoire & or",
  ROMANTIQUE: "Terracotta & rose poudré",
  CONTEMPORAIN: "Noir & champagne",
} satisfies Record<Theme, string>;

export const tracks = {
  none: "Sans musique",
  piano: "Lueur douce · piano",
  strings: "Jardin du soir · cordes",
  custom: "MP3 importé",
} as const;

export type Answer = { eventId: string; status: RsvpStatus; seats: number };
export type InvitationEventView = {
  id: string;
  kind: EventKind;
  label: string;
  startsAt: string;
  venue: string;
  address: string;
  landmark: string;
  capacity: number;
  answer?: Answer;
};

export type InvitationView = {
  demo: boolean;
  guest: string;
  firstName: string;
  secondName: string;
  city: string;
  date: string;
  deadline: string | null;
  closed: boolean;
  timezone: string;
  theme: Theme;
  motif: Motif;
  message: string;
  cover: { src: string; responsive?: boolean } | null;
  gallery: { src: string; alt: string }[];
  audio: string | null;
  events: InvitationEventView[];
};

export function builtInTrack(music: string) {
  return music === "piano" ? "/demo/lueur-douce.mp3" : music === "strings" ? "/demo/jardin-du-soir.mp3" : null;
}
