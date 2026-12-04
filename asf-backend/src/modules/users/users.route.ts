import { Router } from "express";
import usersController from "./users.controller.js";
// import { postUser } from "./user.controller.js";
// improt usersController from "./users.controller.js";

const userRouter = Router();

// POST /api/v1/users
userRouter.post("/", usersController.createUser);

export default userRouter;