-- HomeHi 2.0: all household content is shared by household members.
UPDATE "User" SET "defaultVisibility" = 'HOUSEHOLD';
UPDATE "Entry" SET "visibility" = 'HOUSEHOLD';
UPDATE "Media" SET "visibility" = 'HOUSEHOLD';
UPDATE "CalendarEvent" SET "visibility" = 'HOUSEHOLD';
UPDATE "Task" SET "visibility" = 'HOUSEHOLD';
UPDATE "FamilyProfile" SET "visibility" = 'HOUSEHOLD';
UPDATE "Asset" SET "visibility" = 'HOUSEHOLD';
UPDATE "Trip" SET "visibility" = 'HOUSEHOLD';

-- Built-in travel templates are unique within a household, not per creator.
DROP INDEX IF EXISTS "Trip_householdId_createdBy_templateId_key";
CREATE UNIQUE INDEX "Trip_householdId_templateId_key" ON "Trip"("householdId", "templateId");
