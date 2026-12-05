
import type { Request, Response } from "express";

import ApplicationsService from "./applications.service.js";
import { sendError } from "../../utils/sendError.js";

// Creates an application
const createApplication = async (req: Request, res: Response) => {
  try {
    const result = await ApplicationsService.createApplicationIntoDB(
      req.body,
      { email: res.locals.email, 
        firebaseUid: res.locals.uid 
       }
    );

    return res.status(201).json({
      success: true,
      message: "Application submitted successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to submit application");
  }
};

// Gets the logged-in user's applications
const getMyApplications = async (req: Request, res: Response) => {
  try {
    const result = await ApplicationsService.getMyApplicationsFromDB({
      email: res.locals.email,
      firebaseUid: res.locals.uid,
    });

    return res.status(200).json({
      success: true,
      message: "Applications retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to retrieve applications");
  }
};

// Gets all applications (admin only)
const getAllApplications = async (req: Request, res: Response) => {
  try {
    const result = await ApplicationsService.getAllApplicationsFromDB();

    return res.status(200).json({
      success: true,
      message: "Applications retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to retrieve applications");
  }
};

// Updates application status (admin only)
const updateApplicationStatus = async (
  req: Request,
  res: Response
) => {
  try {
    const result =
      await ApplicationsService.updateApplicationStatusIntoDB(
        req.params.applicationId as string,
        req.body,
       { email: res.locals.email, 
        firebaseUid: res.locals.uid 
       }
      );

    return res.status(200).json({
      success: true,
      message: "Application status updated successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to update application status");
  }
};

const ApplicationsController = {
  createApplication,
  getMyApplications,
  getAllApplications,
  updateApplicationStatus,
};

export default ApplicationsController;
