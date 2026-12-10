import { Router } from "express";
import { verifyToken } from "../../middlewares/verifyToken.js";
import { limitPerAccount } from "../../utils/rateLimit.js";
import * as c from "./promoters.controller.js";

/** /api/promoters: what a signed-in CR, DR or club partner can read about themselves. */
const promotersRouter = Router();

promotersRouter.use(verifyToken);
promotersRouter.get("/me", c.me);
promotersRouter.get("/me/credits", c.myCredits);
promotersRouter.get("/me/certificate.pdf", limitPerAccount("certificate", 20, 60), c.myCertificate);

export default promotersRouter;
