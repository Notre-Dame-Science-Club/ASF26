import type { Request, Response } from "express";
// import { createUser } from "./user.service.js";
import type { CreateUserInput } from "./users.interface.js";
import userService from "./users.service.js";

export const createUser = async (
  req: Request<{}, {}, CreateUserInput>,
  res: Response
): Promise<void> => {
  try {
    const user = await userService.createUserIntoDB(req.body);

    res.status(201).send({
      success: true,
      message: "User created successfully",
      data: user,
    });
  } catch (error: unknown) {
    console.error("Create user error:", error);

    // Handle duplicate email
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      res.status(409).send({
        success: false,
        message: "A user with this email already exists",
      });
      return;
    }

    res.status(500).send({
      success: false,
      message: "Failed to create user",
    });
  }
};

const usersController = {
  createUser,
};

export default usersController;