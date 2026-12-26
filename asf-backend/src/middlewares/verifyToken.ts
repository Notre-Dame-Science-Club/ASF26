import type { Request, Response, NextFunction } from "express";
import { getAuth } from "firebase-admin/auth";
import firebaseApp from "../config/firebase.js";
import { sendWelcomeOnFirstLogin } from "../mail/welcome.js";
import User from "../models/user.model.js";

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

    res.locals.uid = decodedToken.uid;

    if (decodedToken.email && decodedToken.email_verified === true) {
      res.locals.email = decodedToken.email.toLowerCase();
      res.locals.emailVerified = true;
      // First sign-in welcome email. Never blocks or fails the request (see mail/welcome.ts).
      await sendWelcomeOnFirstLogin({ uid: decodedToken.uid, email: decodedToken.email.toLowerCase(), name: decodedToken.name });
      next();
      return;
    }

    // Telegram OTP login: custom token minted by the backend after the
    // phone OTP was verified in Telegram. It carries a telegramId claim
    // and no email; the profile (including email) is completed/edited
    // in the web portal. A linked website account resolves its email.
    const telegramId =
      typeof decodedToken.telegramId === "string"
        ? decodedToken.telegramId
        : undefined;
    if (
      telegramId &&
      (decodedToken.uid === `telegram:${telegramId}` ||
        decodedToken.authProvider === "telegram-otp")
    ) {
      res.locals.telegramId = telegramId;
      res.locals.emailVerified = false;
      const linked = await User.findOne(
        { firebaseUid: decodedToken.uid },
        { email: 1, emailVerified: 1 },
      ).lean();
      if (linked?.email) {
        res.locals.email = String(linked.email).toLowerCase();
        res.locals.emailVerified = Boolean(linked.emailVerified);
      }
      next();
      return;
    }

    res.status(401).json({
      success: false,
      message: "A verified email is required",
    });

    next();
  } catch {
    res.status(401).json({
      success: false,
      message: "Invalid or expired token",
    });
  }
};
