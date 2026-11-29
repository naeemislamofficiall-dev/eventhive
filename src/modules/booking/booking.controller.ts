import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response.js";
import { parse, parseId } from "../../utils/validation.js";
import { createBookingSchema } from "./booking.schema.js";
import * as service from "./booking.service.js";

export async function create(req: Request, res: Response): Promise<void> {
  const input = parse(createBookingSchema, req.body ?? {});
  const booking = await service.bookTickets(req.user!.id, input);
  sendSuccess(res, 201, "Tickets booked successfully", booking);
}

export async function list(req: Request, res: Response): Promise<void> {
  const bookings = await service.listUserBookings(req.user!.id);
  sendSuccess(res, 200, "Bookings retrieved successfully", bookings);
}

export async function cancel(req: Request, res: Response): Promise<void> {
  const booking = await service.cancelBooking(parseId(req.params.id), req.user!.id);
  sendSuccess(res, 200, "Booking cancelled successfully", booking);
}
