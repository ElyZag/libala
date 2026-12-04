ALTER TYPE "EventKind" ADD VALUE 'COUTUMIER' BEFORE 'RECEPTION';

UPDATE "Event"
SET "label" = 'Le mariage religieux'
WHERE "kind" = 'RELIGIEUX' AND "label" = 'La cérémonie religieuse';
