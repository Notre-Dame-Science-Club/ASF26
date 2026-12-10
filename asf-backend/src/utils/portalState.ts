import AppError from "./appError.js";

/**
 * Portal state machine (plan section 4.1). Pure: no database, no clock of its own.
 * The caller passes the SERVER time. The browser clock is never used for this.
 */
export type PortalStatus = "coming_soon" | "open" | "closed";
export type EffectiveState = "coming_soon" | "open" | "closed";

export interface PortalDates {
  status: PortalStatus;
  opensAt?: Date | null;
  closesAt?: Date | null;
}

export const getPortalState = (portal: PortalDates, now: Date): EffectiveState => {
  const t = now.getTime();
  if (portal.status === "closed") return "closed";
  if (portal.closesAt && t > portal.closesAt.getTime()) return "closed";
  if (portal.status === "open") return "open";
  if (portal.status === "coming_soon" && portal.opensAt && t >= portal.opensAt.getTime()) {
    return "open";
  }
  return "coming_soon";
};

// ---- Admin actions (section 4.1 table) -------------------------------------

export type PortalAction =
  | { action: "open"; closesAt?: Date | null; message?: string | null }
  | { action: "close"; message?: string | null }
  | { action: "extend"; closesAt: Date; message?: string | null }
  | { action: "schedule"; opensAt: Date; closesAt?: Date | null; message?: string | null }
  | { action: "reset"; message?: string | null }
  | { action: "message"; message: string | null };

export interface PortalChange {
  status: PortalStatus;
  opensAt: Date | null;
  closesAt: Date | null;
  message: string;
}

const invalid = (message: string, code = "PORTAL_ACTION_INVALID"): never => {
  throw new AppError(message, 409, code);
};

const badDate = (message: string): never => {
  throw new AppError(message, 400, "INVALID_DATE");
};

/**
 * Works out the new stored values for a portal action. Pure: throws AppError when
 * the action is not allowed, never touches the database.
 *
 * - open:     status=open. opensAt cleared. closesAt: omitted = keep a future one and clear a
 *             past one; null = no end date; a date must be in the future.
 * - close:    status=closed, dates kept (so Extend can reopen it).
 * - extend:   needs a closesAt later than now (and later than the current one while the portal
 *             is open). A closed portal is reopened. Refused while still "soon".
 * - schedule: status=coming_soon, opensAt must be in the future, closesAt (optional) after it.
 * - reset:    status=coming_soon, both dates cleared.
 * - message:  only the public message changes.
 */
export const computePortalChange = (
  current: PortalChange,
  input: PortalAction,
  now: Date
): PortalChange => {
  const t = now.getTime();
  const next: PortalChange = { ...current };

  if (input.action !== "message" && input.message !== undefined) {
    next.message = input.message ?? "";
  }

  switch (input.action) {
    case "open": {
      if (input.closesAt === undefined) {
        next.closesAt = current.closesAt && current.closesAt.getTime() > t ? current.closesAt : null;
      } else if (input.closesAt === null) {
        next.closesAt = null;
      } else {
        if (input.closesAt.getTime() <= t) badDate("The closing time must be in the future");
        next.closesAt = input.closesAt;
      }
      next.status = "open";
      next.opensAt = null;
      return next;
    }

    case "close": {
      next.status = "closed";
      return next;
    }

    case "extend": {
      const state = getPortalState(current, now);
      if (input.closesAt.getTime() <= t) badDate("The new closing time must be in the future");

      if (state === "coming_soon") {
        return invalid("This portal has not opened yet. Use Schedule or Open now instead of Extend.");
      }
      if (state === "open") {
        if (!current.closesAt) {
          return invalid("This portal is open with no end date. Use Open now to set an end date.");
        }
        if (input.closesAt.getTime() <= current.closesAt.getTime()) {
          badDate("The new closing time must be later than the current one");
        }
      }
      // state closed (closed early, or past its end): reopen with the new end.
      next.status = state === "closed" ? "open" : current.status;
      if (state === "closed") next.opensAt = null;
      next.closesAt = input.closesAt;
      return next;
    }

    case "schedule": {
      if (input.opensAt.getTime() <= t) badDate("The opening time must be in the future");
      if (input.closesAt && input.closesAt.getTime() <= input.opensAt.getTime()) {
        badDate("The closing time must be after the opening time");
      }
      next.status = "coming_soon";
      next.opensAt = input.opensAt;
      next.closesAt = input.closesAt ?? null;
      return next;
    }

    case "reset": {
      next.status = "coming_soon";
      next.opensAt = null;
      next.closesAt = null;
      return next;
    }

    case "message": {
      next.message = input.message ?? "";
      return next;
    }
  }
};
