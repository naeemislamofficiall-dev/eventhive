import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response.js";
import { parse } from "../../utils/validation.js";
import { loginSchema, signupSchema } from "./auth.schema.js";
import * as service from "./auth.service.js";

export async function signup(req: Request, res: Response): Promise<void> {
  const input = parse(signupSchema, req.body ?? {});
  const user = await service.signup(input);
  sendSuccess(res, 201, "User registered successfully", user);
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = parse(loginSchema, req.body ?? {});
  const data = await service.login(input);
  sendSuccess(res, 200, "Login successful", data);
}
