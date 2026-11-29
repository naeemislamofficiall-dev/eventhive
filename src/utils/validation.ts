import { z } from "zod";
import { AppError, type FieldError } from "./AppError.js";

export function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    message: issue.message,
  }));
}

/** Parse with a zod schema; throws AppError(400) with a field-level errors array on failure. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new AppError(400, "Validation Error", toFieldErrors(result.error));
  }
  return result.data;
}

/** Positive integer path id (e.g. /events/:id). */
export function parseId(raw: unknown, field = "id"): number {
  const value = typeof raw === "string" && /^\d+$/.test(raw) ? Number(raw) : NaN;
  if (!Number.isSafeInteger(value) || value < 1 || value > 2147483647) {
    throw new AppError(400, "Validation Error", [{ field, message: "Must be a valid positive integer" }]);
  }
  return value;
}
