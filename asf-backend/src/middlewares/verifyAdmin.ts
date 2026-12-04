import type { Request, Response, NextFunction } from "express";
import User from "../models/user.model.js";
import { sendError } from "../utils/sendError.js";

export const verifyAdmin = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const user = await User.findOne({ email: res.locals.email });

    if (!user || user.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Admin access required",
      });
      return;
    }

    next();
  } catch (error: unknown) {
    sendError(res, error, "Failed to verify admin access");
  }
};
