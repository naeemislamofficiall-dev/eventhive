import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import type { LoginInput, SignupInput } from "./auth.schema.js";
import * as repo from "./auth.repository.js";

const SALT_ROUNDS = 10; // spec: between 8 and 12
// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", SALT_ROUNDS);

export async function signup(input: SignupInput) {
  const existing = await repo.findByEmail(input.email);
  if (existing) throw new AppError(409, "Email already registered");

  const hash = await bcrypt.hash(input.password, SALT_ROUNDS);
  try {
    return await repo.createUser(input.name, input.email, hash, input.role ?? "attendee");
  } catch (err) {
    // two simultaneous signups with the same email: unique constraint violation
    if ((err as { code?: string }).code === "23505") throw new AppError(409, "Email already registered");
    throw err;
  }
}

export async function login(input: LoginInput) {
  const user = await repo.findByEmail(input.email);
  const valid = await bcrypt.compare(input.password, user?.password ?? DUMMY_HASH);
  if (!user || !valid) throw new AppError(401, "Invalid email or password");

  const options: SignOptions = { expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"] };
  const token = jwt.sign({ id: user.id, role: user.role }, env.JWT_SECRET, options);

  return { token, user: { id: user.id, name: user.name, email: user.email, role: user.role } };
}
