import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import sharp from "sharp";
import { demoInvitation, restoreDemoAnswers } from "../src/lib/demo";
import { eventDate, fromLocal, localInput, validTimezone, weddingDate } from "../src/lib/date";
import { newToken, tokenPattern } from "../src/lib/invitations";
import { cropPhoto, looksLikeMp3, privateMedia } from "../src/lib/media";
import { approvedWhatsAppPortrait } from "../src/lib/whatsapp-preview";
import { RsvpError, validateAnswers } from "../src/lib/rsvp";

test("les invitations de démonstration ont des programmes distincts et sans état partagé", () => {
  const family = demoInvitation("demo-famille")!;
  const civil = demoInvitation("demo-civil")!;
  assert.deepEqual(family.events.map(({ kind, label }) => [kind, label]), [
    ["COUTUMIER", "Mariage coutumier"],
    ["CIVIL", "Le mariage civil"],
    ["RELIGIEUX", "Le mariage religieux"],
    ["RECEPTION", "La réception"],
  ]);
  assert.deepEqual(civil.events.map((event) => event.kind), ["CIVIL", "RECEPTION"]);
  assert.notEqual(family.events.find((event) => event.kind === "RECEPTION")?.capacity, civil.events[1].capacity);
  assert.equal(demoInvitation("invalide"), null);
  assert.equal(demoInvitation("demo-famille")!.events[0].answer, undefined);
});

test("la démo reprend une réponse à la dot sur le mariage coutumier", () => {
  const { events } = demoInvitation("demo-famille")!;
  const legacy = { eventId: "dot", status: "OUI", seats: 2 } as const;
  const current = { eventId: "coutumier", status: "NON", seats: 0 } as const;
  assert.deepEqual(restoreDemoAnswers(JSON.stringify([legacy]), events), [{ ...legacy, eventId: "coutumier" }]);
  assert.deepEqual(restoreDemoAnswers(JSON.stringify([legacy, current]), events), [current]);
});

test("un lien privé utilise 32 octets aléatoires encodés en base64url", () => {
  const tokens = Array.from({ length: 100 }, newToken);
  assert.equal(new Set(tokens).size, 100);
  assert.ok(tokens.every((token) => tokenPattern.test(token) && Buffer.from(token, "base64url").length === 32));
});

test("RSVP accepte une réponse personnelle jusqu’à la date limite incluse", () => {
  const now = new Date("2027-08-01T10:00:00Z");
  assert.doesNotThrow(() => validateAnswers([
    { eventId: "dot", status: "OUI", seats: 3 }, { eventId: "reception", status: "NON", seats: 0 },
  ], [{ id: "dot", capacity: 3 }, { id: "reception", capacity: 2 }], now, now));
});

test("RSVP refuse les places invalides, événements non attribués, doublons et réponses tardives", () => {
  const allow = [{ id: "dot", capacity: 3 }];
  const yes = { eventId: "dot", status: "OUI", seats: 1 } as const;
  const deadline = new Date("2027-08-01T10:00:00Z");
  for (const seats of [0, 4, 1.5]) assert.throws(() => validateAnswers([{ ...yes, seats }], allow, null), RsvpError);
  assert.throws(() => validateAnswers([{ ...yes, status: "NON" }], allow, null), RsvpError);
  assert.throws(() => validateAnswers([{ ...yes, eventId: "civil" }], allow, null), { status: 403 });
  assert.throws(() => validateAnswers([yes, yes], allow, null), RsvpError);
  assert.throws(() => validateAnswers([yes], allow, deadline, new Date(+deadline + 1)), { status: 409 });
});

test("les dates du mariage utilisent le fuseau choisi et rejettent les heures ambiguës", () => {
  const startsAt = fromLocal("2027-08-14T18:30", "Africa/Kinshasa");
  assert.equal(startsAt.toISOString(), "2027-08-14T17:30:00.000Z");
  assert.equal(localInput(startsAt, "Africa/Kinshasa"), "2027-08-14T18:30");
  assert.match(eventDate(startsAt.toISOString(), "Africa/Kinshasa"), /18:30/);
  assert.equal(weddingDate("2027-08-14"), "14 août 2027");
  assert.equal(validTimezone("Fuseau/Inconnu"), false);
  assert.throws(() => fromLocal("2027-03-28T02:30", "Europe/Paris"), RangeError);
  assert.throws(() => fromLocal("2027-10-31T02:30", "Europe/Paris"), RangeError);
});

test("les aperçus d’images ont une taille exacte de 1200 × 630", async () => {
  const source = await readFile("public/demo/couple-mobile.webp");
  for (const [x, y] of [[0, 0], [100, 100]]) {
    const image = await sharp(await cropPhoto(source, x, y)).metadata();
    assert.deepEqual([image.width, image.height, image.format], [1200, 630, "jpeg"]);
  }
  const demo = await sharp("public/demo/whatsapp.jpg").metadata();
  assert.deepEqual([demo.width, demo.height], [1200, 630]);
});

test("les MP3 de démonstration sont reconnus et les plages audio sont servies", async () => {
  const data = await readFile("public/demo/lueur-douce.mp3");
  assert.ok(looksLikeMp3(data));
  assert.equal(looksLikeMp3(Buffer.from("ceci est du texte")), false);
  const request = new Request("https://libala.example/i/test", { headers: { Range: "bytes=0-31" } });
  const response = privateMedia(request, { data, mime: "audio/mpeg" });
  assert.equal(response.status, 206);
  assert.equal(response.headers.get("Content-Range"), "bytes 0-31/" + data.length);
  assert.equal((await response.arrayBuffer()).byteLength, 32);
});

test("le portrait ne devient public qu’avec accord et conserve le cadrage s’il est déjà utilisé", () => {
  assert.deepEqual(approvedWhatsAppPortrait(false, "private-portrait", null), {});
  assert.deepEqual(approvedWhatsAppPortrait(false, "new-portrait", "public-photo"), {});
  assert.deepEqual(approvedWhatsAppPortrait(true, "", "public-photo"), {});
  assert.deepEqual(approvedWhatsAppPortrait(true, "public-photo", "public-photo"), {});
  assert.deepEqual(approvedWhatsAppPortrait(true, "new-portrait", "public-photo"), {
    ogPhotoId: "new-portrait",
    cropX: 50,
    cropY: 50,
  });
});
