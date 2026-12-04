BEGIN;

UPDATE "Event"
SET "kind" = 'COUTUMIER'
WHERE "kind" = 'DOT';

UPDATE "Event"
SET "label" = 'Le mariage coutumier (dot)'
WHERE "kind" = 'COUTUMIER' AND "label" IN ('La dot', 'Le mariage coutumier');

ALTER TYPE "EventKind" RENAME TO "EventKind_legacy";
CREATE TYPE "EventKind" AS ENUM ('CIVIL', 'RELIGIEUX', 'COUTUMIER', 'RECEPTION');
ALTER TABLE "Event" ALTER COLUMN "kind" TYPE "EventKind" USING ("kind"::text::"EventKind");
DROP TYPE "EventKind_legacy";

COMMIT;
