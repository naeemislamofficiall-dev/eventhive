import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../utils/AppError.js";
import { toFieldErrors } from "../utils/validation.js";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.path}` });
};

// 4 parameters => Express treats this as the centralized error handler.
// (Express 5 forwards rejected promises from async handlers here automatically.)
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({ success: false, message: "Validation Error", errors: toFieldErrors(err) });
    return;
  }

  // body-parser errors (malformed JSON, payload too large, ...)
  const status = (err as { status?: number; statusCode?: number })?.status ?? (err as { statusCode?: number })?.statusCode;
  if (typeof status === "number" && status >= 400 && status < 500) {
    const isJson = (err as { type?: string }).type === "entity.parse.failed";
    res.status(400).json({ success: false, message: isJson ? "Malformed JSON in request body" : "Bad request" });
    return;
  }

  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, message: "Internal server error" });
};
