-- 成员档案支持「仅自己可见」：记录创建者，创建者始终能看到自己的档案。
ALTER TABLE "FamilyProfile" ADD COLUMN "createdBy" TEXT;

CREATE INDEX "FamilyProfile_createdBy_idx" ON "FamilyProfile"("createdBy");

-- 已关联账号的档案归属该账号，升级后与之前一样可见。
UPDATE "FamilyProfile" SET "createdBy" = "linkedUserId" WHERE "linkedUserId" IS NOT NULL;
