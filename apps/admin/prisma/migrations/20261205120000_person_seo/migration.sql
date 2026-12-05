-- A team member's own page gets the SEO tab every other page has.
ALTER TABLE "people"
  ADD COLUMN "metaTitle" TEXT,
  ADD COLUMN "metaDescription" TEXT,
  ADD COLUMN "canonicalUrl" TEXT,
  ADD COLUMN "noIndex" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "noFollow" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "ogTitle" TEXT,
  ADD COLUMN "ogDescription" TEXT,
  ADD COLUMN "ogImageId" TEXT,
  ADD COLUMN "twitterCard" TEXT NOT NULL DEFAULT 'summary_large_image',
  ADD COLUMN "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "focusKeyword" TEXT,
  ADD COLUMN "schemaJson" JSONB,
  ADD COLUMN "sitemapPriority" DOUBLE PRECISION NOT NULL DEFAULT 0.5,
  ADD COLUMN "sitemapChangeFreq" TEXT NOT NULL DEFAULT 'monthly';

ALTER TABLE "people" ADD CONSTRAINT "people_ogImageId_fkey"
  FOREIGN KEY ("ogImageId") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;
