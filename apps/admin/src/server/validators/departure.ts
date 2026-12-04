import { z } from 'zod';

/**
 * What the pop-up and a journey page's list of dates draw for a departure.
 *
 * Shared by POST and PATCH so the two cannot disagree about how long a summary
 * may be. Here rather than in the route file because Next refuses a route
 * module that exports anything but its handlers.
 */
export const departureCardFields = {
  imageId: z.string().min(1).nullable().optional(),
  /* A card, not a page: two sentences. The editor shows the count. */
  summary: z.string().trim().max(280).nullable().optional(),
  guideId: z.string().min(1).nullable().optional(),
};
