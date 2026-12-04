import { Router } from "express";
import usersController from "./users.controller.js";
import { verifyToken } from "../../middlewares/verifyToken.js";

const userRouter = Router();

userRouter.post("/", verifyToken, usersController.createUser);
userRouter.get("/me", verifyToken, usersController.getMe);
userRouter.get("/teammate", verifyToken, usersController.getTeammate);

export default userRouter;
