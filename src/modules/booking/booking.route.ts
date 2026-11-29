import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import * as controller from "./booking.controller.js";

const router = Router();

router.use(authenticate, authorize("attendee", "organizer"));

router.post("/", controller.create);
router.get("/", controller.list);
router.patch("/:id/cancel", controller.cancel);

export default router;
