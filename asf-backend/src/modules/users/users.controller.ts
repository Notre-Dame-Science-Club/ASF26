import type { Request, Response } from "express";
import type { CreateUserInput } from "./users.interface.js";
import userService from "./users.service.js";
import { z } from "zod";
import { sendError } from "../../utils/sendError.js";

// Step 10: the profile body is validated here (unknown fields rejected); detailed rules live in the service.
const optionalText = (max: number) => z.string().trim().max(max).nullable().optional();
const createBody = z.strictObject({
  // Only for Telegram OTP sign-ins, which carry no email; Google
  // sign-ins ignore this and always use the verified token email.
  email: z.string().trim().email().max(254).optional(),
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  phone: z.string().trim().min(1, "Phone number is required").max(20),
  studentClass: z.string().trim().min(1, "Class is required").max(20),
  institution: z.string().trim().min(1, "Institution is required").max(40),
  gender: z.string().trim().min(1, "Gender is required").max(20),
  bloodGroup: z.string().trim().min(1, "Blood group is required").max(5),
  address: z.string().trim().min(1, "Address is required").max(300),
  division: z.string().trim().min(1, "Division is required").max(30),
  district: z.string().trim().min(1, "District is required").max(30),
  whatsapp: optionalText(20),
  facebookUrl: optionalText(300),
  profilePicture: optionalText(500),
  crdrCode: optionalText(20),
  clubCode: optionalText(20),
});

const profileBody = z.strictObject({
  division: z.string().trim().min(1, "Division is required").max(30),
  district: z.string().trim().min(1, "District is required").max(30),
  whatsapp: optionalText(20),
  facebookUrl: optionalText(300),
  phone: z.string().trim().min(1).max(20).optional(),
  // Step 13: only used (and then required) for an account that a club pre-registered.
  bloodGroup: z.string().trim().max(5).optional(),
  address: z.string().trim().max(300).optional(),
});

export const createUser = async (
  req: Request<{}, {}, CreateUserInput>,
  res: Response
): Promise<void> => {
  try {
    const body = createBody.parse(req.body ?? {}) as CreateUserInput;
    const email = (res.locals.email as string | undefined) ?? body.email?.toLowerCase();
    if (!email) {
      res.status(400).json({
        success: false,
        message: "Email is required to complete your profile.",
      });
      return;
    }
    const user = await userService.createUserIntoDB(body, {
      firebaseUid: res.locals.uid,
      email,
      emailVerified: Boolean(res.locals.emailVerified),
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
    const user = await userService.getMeFromDB(res.locals.uid, res.locals.email);

    res.status(200).send({
      success: true,
      message: "Profile fetched successfully",
      data: user,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch profile");
  }
};

const promoBody = z.strictObject({
  crdrCode: z.string().trim().max(20).nullable().optional(),
  clubCode: z.string().trim().max(20).nullable().optional(),
});

export const updatePromoCodes = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = promoBody.parse(req.body ?? {});
    const data = await userService.updatePromoCodesIntoDB(res.locals.uid, body);

    res.status(200).send({ success: true, message: "Promo codes saved", data });
  } catch (error: unknown) {
    sendError(res, error, "Failed to save promo codes");
  }
};

export const updateMyProfile = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = profileBody.parse(req.body ?? {});
    const data = await userService.updateMyProfileIntoDB(res.locals.uid, body);

    res.status(200).send({ success: true, message: "Profile updated", data });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update profile");
  }
};

export const getTeammate = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const teammate = await userService.getTeammateFromDB(res.locals.uid, {
      email: req.query.email,
      phone: req.query.phone,
    });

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
  updatePromoCodes,
  updateMyProfile,
  getTeammate,
};

export default usersController;
