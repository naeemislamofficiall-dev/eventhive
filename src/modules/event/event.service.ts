import { AppError } from "../../utils/AppError.js";
import { withTransaction } from "../../utils/transaction.js";
import type { CreateEventInput, UpdateEventInput } from "./event.schema.js";
import * as repo from "./event.repository.js";

export function createEvent(organizerId: number, input: CreateEventInput) {
  return repo.create(organizerId, input);
}

export function listEvents(search?: string) {
  return repo.findAll(search || undefined);
}

export async function getEvent(id: number) {
  const event = await repo.findByIdWithOrganizer(id);
  if (!event) throw new AppError(404, "Event not found");
  return event;
}

/** 404 if missing, 403 if the caller is not the organizer who owns it. */
export async function assertOwnedBy(id: number, userId: number) {
  const event = await repo.findById(id);
  if (!event) throw new AppError(404, "Event not found");
  if (event.organizer_id !== userId) throw new AppError(403, "You can only modify your own events");
  return event;
}

export function updateEvent(id: number, userId: number, input: UpdateEventInput) {
  return withTransaction(async (client) => {
    const event = await repo.findByIdForUpdate(client, id); // lock: no booking can change seats meanwhile
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id !== userId) throw new AppError(403, "You can only modify your own events");

    let newAvailable: number | undefined;
    if (input.total_seats !== undefined) {
      const sold = await repo.sumConfirmedTickets(client, id);
      newAvailable = input.total_seats - sold;
      if (newAvailable < 0) {
        throw new AppError(400, `total_seats cannot be lower than the ${sold} tickets already sold`);
      }
    }
    return repo.update(client, id, input, newAvailable);
  });
}

export function deleteEvent(id: number, userId: number) {
  return withTransaction(async (client) => {
    const event = await repo.findByIdForUpdate(client, id);
    if (!event) throw new AppError(404, "Event not found");
    if (event.organizer_id !== userId) throw new AppError(403, "You can only delete your own events");

    const confirmed = await repo.countConfirmedBookings(client, id);
    if (confirmed > 0) throw new AppError(400, "Cannot delete an event that has confirmed bookings");

    await repo.remove(client, id);
  });
}
