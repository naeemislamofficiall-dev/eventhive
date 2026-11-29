import { Router } from "express";
import { authenticate, authorize } from "../../middleware/auth.middleware.js";
import * as controller from "./event.controller.js";

const router = Router();

router.get("/", controller.list);
router.get("/:id", controller.getOne);
router.post("/", authenticate, authorize("organizer"), controller.create);
router.patch("/:id", authenticate, authorize("organizer"), controller.update);
router.delete("/:id", authenticate, authorize("organizer"), controller.remove);

export default router;
