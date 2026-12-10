import type { Response } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import AppError from "./appError.js";
import { validationFailedBody, zodToFieldErrors } from "./validationErrors.js";

export const sendError = (
  res: Response,
  error: unknown,
  fallbackMessage: string
): void => {
  if (error instanceof AppError) {
    res.status(error.statusCode).send({
      success: false,
      message: error.message,
      ...(error.code ? { code: error.code } : {}),
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).send(validationFailedBody(zodToFieldErrors(error)));
    return;
  }

  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === 11000
  ) {
    res.status(409).send({
      success: false,
      message: "Duplicate entry",
      code: "DUPLICATE_ENTRY",
    });
    return;
  }

  if (error instanceof mongoose.Error.ValidationError) {
    res.status(400).send({
      success: false,
      message: error.message,
      code: "VALIDATION_FAILED",
    });
    return;
  }

  console.error(fallbackMessage, error);

  res.status(500).send({
    success: false,
    message: fallbackMessage,
    code: "INTERNAL_ERROR",
  });
};
