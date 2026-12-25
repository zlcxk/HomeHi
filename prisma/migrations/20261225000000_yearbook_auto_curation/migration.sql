CREATE TABLE "Yearbook" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "householdId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "snapshot" TEXT NOT NULL,
    "snapshotVersion" INTEGER NOT NULL DEFAULT 1,
    "mediaCount" INTEGER NOT NULL DEFAULT 0,
    "highlightCount" INTEGER NOT NULL DEFAULT 0,
    "savedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Yearbook_householdId_fkey"
      FOREIGN KEY ("householdId") REFERENCES "Household" ("id")
      ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Yearbook_householdId_year_key"
ON "Yearbook"("householdId", "year");

CREATE INDEX "Yearbook_householdId_savedAt_idx"
ON "Yearbook"("householdId", "savedAt");
