import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { validationFailedBody, zodToFieldErrors } from "../utils/validationErrors.js";

/**
 * Validates req.body against a zod schema.
 *
 * - On failure answers 400 { success: false, message, code: "VALIDATION_FAILED", errors: [{ path, message }] }.
 * - On success replaces req.body with the parsed value (trimmed, defaults applied).
 * - Use z.strictObject({...}) in the schema to reject unknown fields (plan section 13).
 */
export const validate =
  (schema: ZodType): RequestHandler =>
  (req, res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      res.status(400).json(validationFailedBody(zodToFieldErrors(result.error)));
      return;
    }

    req.body = result.data;
    next();
  };
