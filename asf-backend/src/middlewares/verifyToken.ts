import type { Request, Response, NextFunction } from "express";
import { getAuth } from "firebase-admin/auth";
import firebaseApp from "../config/firebase.js";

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

    const decodedToken = await getAuth(firebaseApp).verifyIdToken(token!);

    if (!decodedToken.email || decodedToken.email_verified !== true) {
      res.status(401).json({
        success: false,
        message: "A verified email is required",
      });
      return;
    }

    res.locals.uid = decodedToken.uid;
    res.locals.email = decodedToken.email.toLowerCase();
    res.locals.emailVerified = true;

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};
