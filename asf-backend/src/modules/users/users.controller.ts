import type { Request, Response } from "express";
import type { CreateUserInput } from "./users.interface.js";
import userService from "./users.service.js";
import { sendError } from "../../utils/sendError.js";

export const createUser = async (
  req: Request<{}, {}, CreateUserInput>,
  res: Response
): Promise<void> => {
  try {
    const user = await userService.createUserIntoDB(req.body, {
      firebaseUid: res.locals.uid,
      email: res.locals.email,
      emailVerified: res.locals.emailVerified,
    });

    res.status(201).send({
      success: true,
      message: "User created successfully",
      data: user,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create user");
  }
};

export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await userService.getMeFromDB(res.locals.uid);

    res.status(200).send({
      success: true,
      message: "Profile fetched successfully",
      data: user,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch profile");
  }
};

export const getTeammate = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const teammate = await userService.getTeammateFromDB(
      res.locals.uid,
      req.query.email
    );

    res.status(200).send({
      success: true,
      message: "Teammate found",
      data: teammate,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to find teammate");
  }
};

const usersController = {
  createUser,
  getMe,
  getTeammate,
};

export default usersController;
