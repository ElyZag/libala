import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { appUrl } from "./config";
import { db } from "./db";

function buildAuth(provisioning = false) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("BETTER_AUTH_SECRET doit comporter au moins 32 caractères.");
  const ip = process.env.TRUSTED_IP_HEADER;
  return betterAuth({
    appName: "Libala",
    baseURL: appUrl(),
    secret,
    database: prismaAdapter(db, { provider: "postgresql", transaction: true }),
    emailAndPassword: { enabled: true, disableSignUp: !provisioning && process.env.ALLOW_PUBLIC_SIGNUP !== "true", minPasswordLength: 12 },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 100 },
    advanced: { ipAddress: { ipAddressHeaders: ip ? [ip] : [], disableIpTracking: !ip } },
  });
}

let auth: ReturnType<typeof buildAuth> | undefined;
export function getAuth() {
  auth ??= buildAuth();
  return auth;
}

export function provisioningAuth() {
  return buildAuth(true);
}

export async function currentUser(requestHeaders?: Headers) {
  const session = await getAuth().api.getSession({ headers: requestHeaders ?? await headers() });
  return session?.user;
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect("/connexion");
  return user;
}
