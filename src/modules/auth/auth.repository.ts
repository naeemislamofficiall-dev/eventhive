import { pool } from "../../config/db.js";
import type { Role } from "../../middleware/auth.middleware.js";

export interface UserRow {
  id: number;
  name: string;
  email: string;
  role: Role;
  created_at: Date;
  updated_at: Date;
}

export interface UserWithPassword extends UserRow {
  password: string;
}

export async function createUser(name: string, email: string, passwordHash: string, role: Role): Promise<UserRow> {
  const { rows } = await pool.query<UserRow>(
    `INSERT INTO users (name, email, password, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at, updated_at`,
    [name, email, passwordHash, role],
  );
  return rows[0]!;
}

export async function findByEmail(email: string): Promise<UserWithPassword | undefined> {
  const { rows } = await pool.query<UserWithPassword>(
    `SELECT id, name, email, password, role, created_at, updated_at FROM users WHERE email = $1`,
    [email],
  );
  return rows[0];
}
