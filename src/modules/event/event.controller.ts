import type { Request, Response } from "express";
import { sendSuccess } from "../../utils/response.js";
import { parse, parseId } from "../../utils/validation.js";
import { createEventSchema, searchQuerySchema, updateEventSchema } from "./event.schema.js";
import * as service from "./event.service.js";

export async function create(req: Request, res: Response): Promise<void> {
  const input = parse(createEventSchema, req.body ?? {});
  const event = await service.createEvent(req.user!.id, input); // organizer_id always from the JWT
  sendSuccess(res, 201, "Event created successfully", event);
}

export async function list(req: Request, res: Response): Promise<void> {
  const { search } = parse(searchQuerySchema, req.query);
  const events = await service.listEvents(search);
  sendSuccess(res, 200, "Events retrieved successfully", events);
}

export async function getOne(req: Request, res: Response): Promise<void> {
  const event = await service.getEvent(parseId(req.params.id));
  sendSuccess(res, 200, "Event retrieved successfully", event);
}

export async function update(req: Request, res: Response): Promise<void> {
  const id = parseId(req.params.id);
  await service.assertOwnedBy(id, req.user!.id); // 404 first, then 403, then body validation
  const input = parse(updateEventSchema, req.body ?? {});
  const event = await service.updateEvent(id, req.user!.id, input);
  sendSuccess(res, 200, "Event updated successfully", event);
}

export async function remove(req: Request, res: Response): Promise<void> {
  const id = parseId(req.params.id);
  await service.deleteEvent(id, req.user!.id);
  sendSuccess(res, 200, "Event deleted successfully", null);
}
