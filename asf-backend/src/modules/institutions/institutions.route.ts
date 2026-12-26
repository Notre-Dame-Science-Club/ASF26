import { Router } from "express";
import institutionsController from "./institutions.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { limitPerAccount } from "../../utils/rateLimit.js";

const institutionRouter = Router();
institutionRouter.get("/", institutionsController.getInstitutions);
// Profile setup picks from the bundled institution list (or "Others"
// free text); this find-or-creates the record by name ("NAME [EIIN]")
// and returns its id for the profile's institution field.
institutionRouter.post("/", verifyToken, limitPerAccount("institution-create", 30, 60), institutionsController.createInstitution);

export default institutionRouter;
