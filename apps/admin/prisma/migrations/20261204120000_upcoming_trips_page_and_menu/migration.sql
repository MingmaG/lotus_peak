-- The Upcoming trips page, and a way to it from the menus.
--
-- Data, not schema: the `Page` row behind `/upcoming-trips` (its title, lead and
-- SEO are the office's to edit, as every index page's are, and it is what puts
-- the page in the sitemap), and an "Upcoming trips" link after "Our trips" in the
-- header and in the footer's journeys column.
--
-- Written so that it can only add. Nothing is inserted where a row for the
-- page or a link to it already exists, and nothing the office wrote is
-- changed — the links after "Our trips" move down one place to make room, in
-- the order the office left them. A database without the menus (one that has
-- not been seeded) gets no links; the seed adds them there.

INSERT INTO "pages" (
  "id", "slug", "path", "title", "eyebrow", "lead", "sections", "isSystem", "showInSitemap",
  "status", "publishedAt", "metaTitle", "metaDescription", "sitemapPriority", "sitemapChangeFreq",
  "createdAt", "updatedAt"
)
VALUES (
  'page_upcoming_trips', 'upcoming-trips', '/upcoming-trips', 'Upcoming trips', 'Set dates',
  'Small groups, on dates already set, each with the guide who leads it. If none of these suits, tell us when you would like to come and we will build the journey around it.',
  '[]'::jsonb, true, true, 'PUBLISHED', now(), 'Upcoming trips',
  'Small-group journeys through Bhutan on dates already set, each with the guide who leads it.',
  0.8, 'weekly', now(), now()
)
ON CONFLICT DO NOTHING;

DO $$
DECLARE
  m RECORD;
  anchor INTEGER;
  slot INTEGER;
BEGIN
  FOR m IN SELECT "id" FROM "menus" WHERE "location" IN ('HEADER', 'FOOTER_ONE') LOOP
    IF EXISTS (SELECT 1 FROM "menu_items" WHERE "menuId" = m."id" AND "href" = '/upcoming-trips') THEN
      CONTINUE;
    END IF;

    SELECT "sortOrder" INTO anchor
    FROM "menu_items"
    WHERE "menuId" = m."id" AND "href" = '/trips' AND "isCta" = false AND "parentId" IS NULL
    ORDER BY "sortOrder"
    LIMIT 1;

    IF anchor IS NOT NULL THEN
      UPDATE "menu_items" SET "sortOrder" = "sortOrder" + 1, "updatedAt" = now()
      WHERE "menuId" = m."id" AND "parentId" IS NULL AND "sortOrder" > anchor;
      slot := anchor + 1;
    ELSE
      SELECT COALESCE(MAX("sortOrder"), 0) + 1 INTO slot FROM "menu_items" WHERE "menuId" = m."id";
    END IF;

    INSERT INTO "menu_items" ("id", "menuId", "label", "href", "sortOrder", "createdAt", "updatedAt")
    VALUES ('menu_upcoming_trips_' || m."id", m."id", 'Upcoming trips', '/upcoming-trips', slot, now(), now());
  END LOOP;
END $$;
