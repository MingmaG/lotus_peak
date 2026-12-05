-- When a pop-up opens, and how often a notice comes back.
--
-- Pop-ups waited a fixed six seconds after the page's scripts had loaded —
-- eight for the departures pop-up — so on a home page with a film and large
-- photographs they arrived long after the visitor had started reading. Each
-- pop-up banner now has its own delay, counted from when the page began to
-- load, and the office chooses how often a notice is seen again: once, once a
-- visit, once a day, or every time. The departures pop-up's two values are a
-- setting, because it is not a row of its own.
--
-- Additive. Every existing notice keeps behaving as it did (`ONCE`); pop-up
-- banners open two seconds in rather than six.

-- CreateEnum
CREATE TYPE "NoticeFrequency" AS ENUM ('ONCE', 'SESSION', 'DAILY', 'ALWAYS');

-- AlterTable
ALTER TABLE "announcements" ADD COLUMN     "frequency" "NoticeFrequency" NOT NULL DEFAULT 'ONCE';

-- AlterTable
ALTER TABLE "banners" ADD COLUMN     "delaySeconds" INTEGER NOT NULL DEFAULT 2,
ADD COLUMN     "frequency" "NoticeFrequency" NOT NULL DEFAULT 'ONCE';

-- The departures pop-up: once per visitor, three seconds in.
INSERT INTO "settings" ("id", "group", "key", "value", "isSecret", "updatedAt")
VALUES ('setting_popups_departures', 'popups', 'departures', '{"frequency":"ONCE","delaySeconds":3}'::jsonb, false, now())
ON CONFLICT ("group", "key") DO NOTHING;
