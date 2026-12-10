import type { Request, Response } from "express";
import type {
  CreateRegistrationInput,
  RegistrationFilters,
  UpdateRegistrationStatusInput,
} from "./registrations.interface.js";
import registrationsService from "./registrations.service.js";
import { sendError } from "../../utils/sendError.js";

export const createRegistration = async (
  req: Request<{}, {}, CreateRegistrationInput>,
  res: Response
): Promise<void> => {
  try {
    const registration = await registrationsService.createRegistrationIntoDB(
      res.locals.uid,
      req.body
    );

    res.status(201).send({
      success: true,
      message: "Registration created successfully",
      data: registration,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create registration");
  }
};

export const getMyRegistrations = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const registrations = await registrationsService.getMyRegistrationsFromDB(
      res.locals.uid
    );

    res.status(200).send({
      success: true,
      message: "Registrations fetched successfully",
      data: registrations,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch registrations");
  }
};

export const cancelRegistration = async (
  req: Request<{ id: string }>,
  res: Response
): Promise<void> => {
  try {
    const result = await registrationsService.cancelRegistrationFromDB(
      res.locals.uid,
      req.params.id as string
    );

    res.status(200).send({
      success: true,
      message: "Registration cancelled successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to cancel registration");
  }
};

export const getRegistrations = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const filters: RegistrationFilters = {};

    if (typeof req.query.subSegment === "string" && req.query.subSegment) {
      filters.subSegment = req.query.subSegment;
    }

    if (typeof req.query.status === "string" && req.query.status) {
      filters.status = req.query.status;
    }

    const registrations = await registrationsService.getRegistrationsFromDB(filters);

    res.status(200).send({
      success: true,
      message: "Registrations fetched successfully",
      data: registrations,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch registrations");
  }
};

export const updateRegistrationStatus = async (
  req: Request<{ id: string }, {}, UpdateRegistrationStatusInput>,
  res: Response
): Promise<void> => {
  try {
    const registration = await registrationsService.updateRegistrationStatusIntoDB(
      res.locals.email,
      req.params.id as string,
      req.body
    );

    res.status(200).send({
      success: true,
      message: "Registration status updated successfully",
      data: registration,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update registration status");
  }
};

const registrationsController = {
  createRegistration,
  getMyRegistrations,
  cancelRegistration,
  getRegistrations,
  updateRegistrationStatus,
};

export default registrationsController;
