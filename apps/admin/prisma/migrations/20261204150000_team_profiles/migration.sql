-- People get a place in the company and a page of their own.
--
-- The About page introduces the team in order — the founder, then whoever runs
-- the company with them, then the guides, then the office — and each of them
-- links to `/about/team/<slug>`: a portrait, the whole bio, a gallery, and the
-- licences, certificates and awards that a guide is asked about.
--
-- Additive. Existing people are given a slug from their name (made unique with
-- -2, -3 as the panel does) and a group from their role, so nobody already on
-- the site disappears from it; the office can correct either afterwards.

-- CreateEnum
CREATE TYPE "PersonGroup" AS ENUM ('FOUNDER', 'LEADERSHIP', 'GUIDE', 'TEAM');

-- CreateEnum
CREATE TYPE "CredentialKind" AS ENUM ('LICENCE', 'CERTIFICATE', 'AWARD');

-- AlterTable: slug is added nullable, filled, then made required.
ALTER TABLE "people" ADD COLUMN     "group" "PersonGroup" NOT NULL DEFAULT 'GUIDE',
ADD COLUMN     "hometown" TEXT,
ADD COLUMN     "showOnAbout" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "since" INTEGER,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "slugHistory" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "specialities" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "summary" TEXT;

WITH base AS (
  SELECT "id",
         COALESCE(NULLIF(TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE("name", '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'person') AS root,
         ROW_NUMBER() OVER (
           PARTITION BY COALESCE(NULLIF(TRIM(BOTH '-' FROM LOWER(REGEXP_REPLACE("name", '[^a-zA-Z0-9]+', '-', 'g'))), ''), 'person')
           ORDER BY "sortOrder", "createdAt"
         ) AS n
  FROM "people"
)
UPDATE "people" p
SET "slug" = CASE WHEN base.n = 1 THEN base.root ELSE base.root || '-' || base.n END
FROM base
WHERE base."id" = p."id";

ALTER TABLE "people" ALTER COLUMN "slug" SET NOT NULL;

UPDATE "people" SET "group" = CASE
  WHEN "role" ILIKE '%founder%' THEN 'FOUNDER'::"PersonGroup"
  WHEN "role" ILIKE '%director%' OR "role" ILIKE '%manager%' THEN 'LEADERSHIP'::"PersonGroup"
  WHEN "role" ILIKE '%guide%' OR "role" ILIKE '%lam%' OR "role" ILIKE '%teacher%' THEN 'GUIDE'::"PersonGroup"
  ELSE 'TEAM'::"PersonGroup"
END;

-- CreateTable
CREATE TABLE "person_gallery_items" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "mediaId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "person_gallery_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "person_credentials" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "kind" "CredentialKind" NOT NULL,
    "title" TEXT NOT NULL,
    "issuer" TEXT,
    "year" INTEGER,
    "note" TEXT,
    "imageId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "person_credentials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "person_gallery_items_personId_sortOrder_idx" ON "person_gallery_items"("personId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "person_gallery_items_personId_mediaId_key" ON "person_gallery_items"("personId", "mediaId");

-- CreateIndex
CREATE INDEX "person_credentials_personId_sortOrder_idx" ON "person_credentials"("personId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "people_slug_key" ON "people"("slug");

-- CreateIndex
CREATE INDEX "people_group_sortOrder_idx" ON "people"("group", "sortOrder");

-- AddForeignKey
ALTER TABLE "person_gallery_items" ADD CONSTRAINT "person_gallery_items_personId_fkey" FOREIGN KEY ("personId") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_gallery_items" ADD CONSTRAINT "person_gallery_items_mediaId_fkey" FOREIGN KEY ("mediaId") REFERENCES "media"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_credentials" ADD CONSTRAINT "person_credentials_personId_fkey" FOREIGN KEY ("personId") REFERENCES "people"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "person_credentials" ADD CONSTRAINT "person_credentials_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
