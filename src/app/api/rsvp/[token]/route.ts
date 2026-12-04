import { appUrl } from "@/lib/config";
import { demoInvitation } from "@/lib/demo";
import { tokenPattern } from "@/lib/invitations";
import { readBytes } from "@/lib/media";
import { answerSchema, RsvpError, saveAnswers, validateAnswers } from "@/lib/rsvp";
import { allowAttempt, rateIdentity } from "@/lib/throttle";

export async function POST(request: Request, { params }: { params: Promise<{ token: string }> }) {
  if (request.headers.get("origin") !== appUrl()) return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  const { token } = await params;
  const demo = demoInvitation(token);
  if (!demo && !tokenPattern.test(token)) return Response.json({ error: "Invitation introuvable." }, { status: 404 });
  const type = request.headers.get("content-type")?.split(";")[0];
  if (type !== "application/json") return Response.json({ error: "Format de réponse invalide." }, { status: 415 });
  const body = await readBytes(request, 8192);
  let input: unknown;
  try { input = body && JSON.parse(body.toString("utf8")); } catch { input = null; }
  const parsed = answerSchema.safeParse(input);
  if (!parsed.success) return Response.json({ error: "Vérifiez les réponses saisies." }, { status: 400 });
  try {
    if (demo) {
      validateAnswers(parsed.data.answers, demo.events, null);
      return Response.json({ answers: parsed.data.answers });
    }
    if (!(await allowAttempt("rsvp-ip", rateIdentity(request.headers), 60)) || !(await allowAttempt("rsvp-token", token, 20))) {
      return Response.json({ error: "Trop de tentatives. Réessayez dans une minute." }, { status: 429 });
    }
    return Response.json({ answers: await saveAnswers(token, parsed.data.answers) });
  } catch (error) {
    if (error instanceof RsvpError) return Response.json({ error: error.message }, { status: error.status });
    return Response.json({ error: "L’enregistrement est indisponible. Réessayez dans un instant." }, { status: 503 });
  }
}
