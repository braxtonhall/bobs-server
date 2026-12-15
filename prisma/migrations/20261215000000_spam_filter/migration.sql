-- AlterTable
ALTER TABLE "Box" ADD COLUMN "filter" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Permission" ADD COLUMN "canSetFilter" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE INDEX "Post_notified_dead_idx" ON "Post"("notified", "dead");

-- Replies missed by the old look back window, so they are not sent late
UPDATE "Post" SET "notified" = true
WHERE "notified" = false AND "parentId" IS NOT NULL AND "createdAt" < strftime('%s', 'now', '-2 days') * 1000;
