-- HomeHi 2.0: all household content is shared by household members.
UPDATE "User" SET "defaultVisibility" = 'HOUSEHOLD';
UPDATE "Entry" SET "visibility" = 'HOUSEHOLD';
UPDATE "Media" SET "visibility" = 'HOUSEHOLD';
UPDATE "CalendarEvent" SET "visibility" = 'HOUSEHOLD';
UPDATE "Task" SET "visibility" = 'HOUSEHOLD';
UPDATE "FamilyProfile" SET "visibility" = 'HOUSEHOLD';
UPDATE "Asset" SET "visibility" = 'HOUSEHOLD';
UPDATE "Trip" SET "visibility" = 'HOUSEHOLD';

-- If older versions created the same built-in template for multiple members,
-- keep every trip and turn duplicates into normal trips before changing the unique scope.
UPDATE "Trip"
SET "templateId" = NULL
WHERE "templateId" IS NOT NULL
  AND "id" NOT IN (
    SELECT MIN("id")
    FROM "Trip"
    WHERE "templateId" IS NOT NULL
    GROUP BY "householdId", "templateId"
  );

-- Built-in travel templates are unique within a household, not per creator.
DROP INDEX IF EXISTS "Trip_householdId_createdBy_templateId_key";
CREATE UNIQUE INDEX "Trip_householdId_templateId_key" ON "Trip"("householdId", "templateId");
