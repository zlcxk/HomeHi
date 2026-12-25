CREATE TABLE "LocationConsent" (
  "householdId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "latitude" REAL,
  "longitude" REAL,
  "accuracyMeters" REAL,
  "locationUpdatedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "LocationConsent_pkey" PRIMARY KEY ("householdId", "userId"),
  CONSTRAINT "LocationConsent_householdId_userId_fkey"
    FOREIGN KEY ("householdId", "userId") REFERENCES "HouseholdMember" ("householdId", "userId")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "LocationConsent_householdId_enabled_idx"
ON "LocationConsent"("householdId", "enabled");

CREATE TABLE "DistanceHeartbeat" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "householdId" TEXT NOT NULL,
  "userAId" TEXT NOT NULL,
  "userBId" TEXT NOT NULL,
  "dayKey" TEXT NOT NULL,
  "sampleCount" INTEGER NOT NULL DEFAULT 0,
  "totalDistanceMeters" REAL NOT NULL DEFAULT 0,
  "minDistanceMeters" REAL NOT NULL,
  "maxDistanceMeters" REAL NOT NULL,
  "lastDistanceMeters" REAL NOT NULL,
  "lastMeasuredAt" DATETIME NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "DistanceHeartbeat_householdId_userAId_fkey"
    FOREIGN KEY ("householdId", "userAId") REFERENCES "HouseholdMember" ("householdId", "userId")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "DistanceHeartbeat_householdId_userBId_fkey"
    FOREIGN KEY ("householdId", "userBId") REFERENCES "HouseholdMember" ("householdId", "userId")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DistanceHeartbeat_householdId_userAId_userBId_dayKey_key"
ON "DistanceHeartbeat"("householdId", "userAId", "userBId", "dayKey");
CREATE INDEX "DistanceHeartbeat_householdId_dayKey_idx"
ON "DistanceHeartbeat"("householdId", "dayKey");
CREATE INDEX "DistanceHeartbeat_userAId_dayKey_idx"
ON "DistanceHeartbeat"("userAId", "dayKey");
CREATE INDEX "DistanceHeartbeat_userBId_dayKey_idx"
ON "DistanceHeartbeat"("userBId", "dayKey");
