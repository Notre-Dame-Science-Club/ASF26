import { Router } from "express";
import institutionsController from "./institutions.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { verifyAdmin } from "../../middlewares/verifyAdmin.js";

const institutionRouter = Router();

institutionRouter.get("/", institutionsController.getInstitutions);
institutionRouter.post("/", verifyToken, institutionsController.createInstitution);
institutionRouter.patch(
  "/:id",
  verifyToken,
  verifyAdmin,
  institutionsController.updateInstitution
);

export default institutionRouter;
