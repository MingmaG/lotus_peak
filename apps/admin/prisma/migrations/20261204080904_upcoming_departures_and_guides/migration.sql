-- Departures become things the office can put in front of a visitor.
--
-- A departure gains a photograph, a sentence for its card, a guide, and a
-- switch for the "coming departures" pop-up. An enquiry gains the departure it
-- was made about, so that registering for a date is an enquiry with that date
-- on it rather than a second kind of row.
--
-- Additive only: every column is nullable or has a default, and every foreign
-- key sets null, so removing a photograph, a person or a departure never
-- removes anything that pointed at it.

-- AlterTable
ALTER TABLE "departures" ADD COLUMN     "guideId" TEXT,
ADD COLUMN     "imageId" TEXT,
ADD COLUMN     "showInPopup" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "summary" TEXT;

-- AlterTable
ALTER TABLE "enquiries" ADD COLUMN     "departureId" TEXT;

-- CreateIndex
CREATE INDEX "departures_guideId_idx" ON "departures"("guideId");

-- CreateIndex
CREATE INDEX "enquiries_departureId_idx" ON "enquiries"("departureId");

-- AddForeignKey
ALTER TABLE "departures" ADD CONSTRAINT "departures_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departures" ADD CONSTRAINT "departures_guideId_fkey" FOREIGN KEY ("guideId") REFERENCES "people"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiries" ADD CONSTRAINT "enquiries_departureId_fkey" FOREIGN KEY ("departureId") REFERENCES "departures"("id") ON DELETE SET NULL ON UPDATE CASCADE;
