import { z } from "zod";

const email = z
  .string({ error: "Email is required" })
  .trim()
  .toLowerCase()
  .max(255)
  .pipe(z.email({ error: "Must be a valid email address" }));

export const signupSchema = z.object({
  name: z.string({ error: "Name is required" }).trim().min(1, "Name is required").max(255),
  email,
  password: z.string({ error: "Password is required" }).min(6, "Password must be at least 6 characters").max(72),
  role: z.enum(["attendee", "organizer"], { error: "Role must be 'attendee' or 'organizer'" }).optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string({ error: "Password is required" }).min(1, "Password is required"),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
