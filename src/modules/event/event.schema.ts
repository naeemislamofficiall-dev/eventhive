import { z } from "zod";

const text = (label: string, max: number) =>
  z.string({ error: `${label} is required` }).trim().min(1, `${label} is required`).max(max);

const dateField = z
  .string({ error: "Date is required" })
  .trim()
  .min(1, "Date is required")
  .refine((v) => !Number.isNaN(Date.parse(v)), "Must be a valid date/time (ISO 8601)");

const totalSeats = z
  .number({ error: "total_seats must be a number" })
  .int("total_seats must be an integer")
  .min(1, "total_seats must be greater than 0")
  .max(1_000_000, "total_seats is too large");

const price = z
  .number({ error: "price must be a number" })
  .min(0, "price must be 0 or greater")
  .max(99_999_999, "price is too large");

export const createEventSchema = z.object({
  title: text("Title", 255),
  description: text("Description", 10_000),
  category: text("Category", 100),
  date: dateField,
  location: text("Location", 255),
  total_seats: totalSeats,
  price,
});

export const updateEventSchema = z
  .object({
    title: text("Title", 255).optional(),
    description: text("Description", 10_000).optional(),
    category: text("Category", 100).optional(),
    date: dateField.optional(),
    location: text("Location", 255).optional(),
    total_seats: totalSeats.optional(),
    price: price.optional(),
  })
  .refine((v) => Object.values(v).some((x) => x !== undefined), {
    message: "At least one field must be provided",
    path: ["body"],
  });

export const searchQuerySchema = z.object({
  search: z.string().trim().optional(),
});

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
