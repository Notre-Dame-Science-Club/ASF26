import { Router } from "express";
import registrationsController from "./registrations.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { requirePortalOpen } from "../../middlewares/requirePortalOpen.js";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";

const registrationRouter = Router();

// Every new event registration needs the participant portal to be open.
registrationRouter.post(
  "/",
  verifyToken,
  requirePortalOpen("participant"),
  registrationsController.createRegistration
);
registrationRouter.get("/mine", verifyToken, registrationsController.getMyRegistrations);
registrationRouter.get(
  "/",
  verifyToken,
  verifyAdmin,
  registrationsController.getRegistrations
);
registrationRouter.patch(
  "/:id/status",
  verifyToken,
  verifyAdmin,
  registrationsController.updateRegistrationStatus
);
registrationRouter.delete(
  "/:id",
  verifyToken,
  registrationsController.cancelRegistration
);

export default registrationRouter;
