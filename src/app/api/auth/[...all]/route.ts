import { toNextJsHandler } from "better-auth/next-js";
import { getAuth } from "@/lib/auth";
import { allowAttempt, rateIdentity } from "@/lib/throttle";

export function GET(request: Request) {
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request) {
  const path = new URL(request.url).pathname;
  if (path.endsWith("/sign-in/email") || path.endsWith("/sign-up/email")) {
    if (!(await allowAttempt("connexion", rateIdentity(request.headers), 15, 300))) {
      return Response.json({ message: "Trop de tentatives. Réessayez dans quelques minutes." }, { status: 429 });
    }
  }
  return toNextJsHandler(getAuth()).POST(request);
}
