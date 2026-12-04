import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { db } from "./db";

export function rateIdentity(headers: Headers) {
  const header = process.env.TRUSTED_IP_HEADER;
  const value = header ? headers.get(header)?.trim() : null;
  return value && isIP(value) ? value : "unknown";
}

export async function allowAttempt(scope: string, identity: string, limit: number, seconds = 60) {
  const key = createHash("sha256").update(scope + ":" + identity).digest("hex");
  const period = seconds * 1000;
  const bucket = new Date(Math.floor(Date.now() / period) * period);
  const rows = await db.$queryRaw<{ count: number }[]>`
    INSERT INTO "Throttle" ("key", "bucket", "count") VALUES (${key}, ${bucket}, 1)
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "Throttle"."bucket" = EXCLUDED."bucket" THEN LEAST("Throttle"."count" + 1, ${limit + 1}) ELSE 1 END,
      "bucket" = EXCLUDED."bucket"
    RETURNING "count"
  `;
  return rows[0].count <= limit;
}
