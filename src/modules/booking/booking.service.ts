import { AppError } from "../../utils/AppError.js";
import { withTransaction } from "../../utils/transaction.js";
import * as eventRepo from "../event/event.repository.js";
import type { CreateBookingInput } from "./booking.schema.js";
import * as repo from "./booking.repository.js";

export function bookTickets(userId: number, input: CreateBookingInput) {
  return withTransaction(async (client) => {
    // Row lock on the event serializes concurrent bookings => no overselling.
    const event = await eventRepo.findByIdForUpdate(client, input.event_id);
    if (!event) throw new AppError(404, "Event not found");

    if (event.organizer_id === userId) {
      throw new AppError(403, "Organizers cannot book tickets for their own events");
    }
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Cannot book tickets for an event that has already passed");
    }
    if (event.available_seats < input.tickets_booked) {
      throw new AppError(400, "Insufficient available seats for this event");
    }

    const booking = await repo.create(client, event.id, userId, input.tickets_booked, event.price);
    await repo.decrementSeats(client, event.id, input.tickets_booked);
    return booking;
  });
}

export function listUserBookings(userId: number) {
  return repo.findByAttendee(userId);
}

export async function cancelBooking(bookingId: number, userId: number) {
  const preview = await repo.findById(bookingId);
  if (!preview) throw new AppError(404, "Booking not found");
  if (preview.attendee_id !== userId) throw new AppError(403, "You can only cancel your own bookings");

  return withTransaction(async (client) => {
    // Same lock order as booking (event first, then booking) to avoid deadlocks.
    const event = await eventRepo.findByIdForUpdate(client, preview.event_id);
    const booking = await repo.findByIdForUpdate(client, bookingId);
    if (!event || !booking) throw new AppError(404, "Booking not found");

    if (booking.status === "cancelled") throw new AppError(409, "Booking is already cancelled");
    if (event.date.getTime() <= Date.now()) {
      throw new AppError(400, "Cannot cancel a booking after the event has started");
    }

    const cancelled = await repo.markCancelled(client, bookingId);
    await repo.incrementSeats(client, event.id, booking.tickets_booked);
    return cancelled;
  });
}
