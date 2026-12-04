// It is not finished yes

import type { Request, Response, NextFunction } from "express";
import admin from "firebase-admin";

export const verifyToken = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({
        success: false,
        message: "Unauthorized access",
      });
      return;
    }

    const token = authHeader.split(" ")[1];

    const decodedToken = await admin.auth().verifyIdToken(token!);

    // Store verified identity for the next middleware/controller
    res.locals.uid = decodedToken.uid;
    res.locals.email = decodedToken.email;

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};