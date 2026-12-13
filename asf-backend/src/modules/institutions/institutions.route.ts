import { Router } from "express";
import institutionsController from "./institutions.controller.js";

// Step 15: only the public list is left (the old create and edit routes are gone; admins see /api/admin/institutions).
const institutionRouter = Router();
institutionRouter.get("/", institutionsController.getInstitutions);

export default institutionRouter;
