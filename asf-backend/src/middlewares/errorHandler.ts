import type { ErrorRequestHandler } from "express";
import { sendError } from "../utils/sendError.js";

/**
 * The one central error handler (registered last in app.ts).
 * Express 5 forwards errors from async handlers here automatically.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  // Errors raised by Express body parsers (bad JSON, body too large, ...).
  if (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    typeof error.type === "string" &&
    error.type.startsWith("entity.")
  ) {
    const status =
      "status" in error && typeof error.status === "number" ? error.status : 400;
    res.status(status).json({
      success: false,
      message:
        error.type === "entity.too.large"
          ? "Request body is too large"
          : "Request body could not be read",
      code: error.type === "entity.too.large" ? "BODY_TOO_LARGE" : "INVALID_BODY",
    });
    return;
  }

  sendError(res, error, "Something went wrong");
};
