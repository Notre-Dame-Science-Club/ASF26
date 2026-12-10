import type { ZodError } from "zod";

export interface FieldError {
  path: string;
  message: string;
}

// Turns a zod error into the { path, message } list used in API responses.
export const zodToFieldErrors = (error: ZodError): FieldError[] =>
  error.issues.map((issue) => ({
    path: issue.path.map(String).join("."),
    message: issue.message,
  }));

// Builds the body of a VALIDATION_FAILED response.
export const validationFailedBody = (errors: FieldError[]) => {
  const first = errors[0];
  const detail = first ? (first.path ? `${first.path}: ${first.message}` : first.message) : "";

  return {
    success: false as const,
    message: detail ? `Validation failed. ${detail}` : "Validation failed",
    code: "VALIDATION_FAILED",
    errors,
  };
};
