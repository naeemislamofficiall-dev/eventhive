import { z } from "zod";

export const createBookingSchema = z.object({
  event_id: z
    .number({ error: "event_id must be a number" })
    .int("event_id must be an integer")
    .min(1, "event_id must be a positive integer")
    .max(2147483647, "event_id is too large"),
  tickets_booked: z
    .number({ error: "tickets_booked must be a number" })
    .int("tickets_booked must be an integer")
    .min(1, "Must be at least 1")
    .max(100000, "tickets_booked is too large"),
});

export type CreateBookingInput = z.infer<typeof createBookingSchema>;
