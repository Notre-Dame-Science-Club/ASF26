import { Router } from "express";
import registrationsController from "./registrations.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { requirePortalOpen } from "../../middlewares/requirePortalOpen.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import { requireTurnstile } from "../../utils/turnstile.js";

// Step 15: the old admin list and status routes are gone (admins use /api/admin/registrations).
const registrationRouter = Router();

// Every new event registration needs the participant portal to be open.
registrationRouter.post("/", verifyToken, limitPerAccount("registration", 60, 60), requireTurnstile("registration"), requirePortalOpen("participant"), registrationsController.createRegistration);
registrationRouter.get("/mine", verifyToken, registrationsController.getMyRegistrations);
registrationRouter.delete("/:id", verifyToken, limitPerAccount("registration-cancel", 30, 60), registrationsController.cancelRegistration);

export default registrationRouter;
