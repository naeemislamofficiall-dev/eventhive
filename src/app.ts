import express from "express";
import { ensureSchema } from "./config/db.js";
import { errorHandler, notFoundHandler } from "./middleware/error.middleware.js";
import authRoutes from "./modules/auth/auth.route.js";
import bookingRoutes from "./modules/booking/booking.route.js";
import eventRoutes from "./modules/event/event.route.js";

const app = express();

app.disable("x-powered-by");
app.use(express.json());

app.get("/", (_req, res) => {
  res.json({ success: true, message: "EventHive API is running", data: null });
});

// Make sure tables exist before any /api request (once per process).
app.use("/api", async (_req, _res, next) => {
  await ensureSchema();
  next();
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/events", eventRoutes);
app.use("/api/v1/bookings", bookingRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
