import type { Role } from "../middleware/auth.middleware.js";

declare global {
  namespace Express {
    interface Request {
      user?: { id: number; role: Role };
    }
  }
}

export {};
