
import type { Request, Response } from "express";

import AppError from "../../utils/appError.js";
import submissionService from "./submissions.service.js";

import type {
  CreateSubmissionInput,
  UpdateSubmissionInput,
  UpdateSubmissionStatusInput,
} from "./submissions.interface.js";
import { sendError } from "../../utils/sendError.js";

// Create submission
const createSubmission = async (
  req: Request<{}, {}, CreateSubmissionInput>,
  res: Response
) => {
  try {
    const result = await submissionService.createSubmissionIntoDB(
      req.body,
      { email: res.locals.email }
    );

    res.status(201).json({ 
      success: true,
      message: "Submission created successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create submission");
  }
};

// Get my submissions
const getMySubmissions = async (
  req: Request,
  res: Response
) => {
  try {
    const result = await submissionService.getMySubmissionsFromDB({
      email: res.locals.email,
    });

    res.status(200).json({
      success: true,
      message: "Your submissions retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to retrieve your submissions");
  }
};

// Get all submissions
const getAllSubmissions = async (
  req: Request,
  res: Response
) => {
  try {
    const result = await submissionService.getAllSubmissionsFromDB({
      email: res.locals.email,
    });

    res.status(200).json({
      success: true,
      message: "Submissions retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to retrieve submissions");
  }
};

// Get a particular submission
const getSubmission = async (
  req: Request<{ submissionId: string }>,
  res: Response
) => {
  try {
    const result = await submissionService.getSubmissionFromDB(
      req.params.submissionId as string,
      { email: res.locals.email }
    );

    res.status(200).json({
      success: true,
      message: "Submission retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to retrieve submission");
  }
};

// Update submission
const updateSubmission = async (
  req: Request<{ submissionId: string }, {}, UpdateSubmissionInput>,
  res: Response
) => {
  try {
    const result = await submissionService.updateSubmissionIntoDB(
      req.params.submissionId as string,
      req.body,
      { email: res.locals.email }
    );

    res.status(200).json({
      success: true,
      message: "Submission updated successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update submission");
  }
};

// Update submission status
const updateSubmissionStatus = async (
  req: Request<
    { submissionId: string },
    {},
    UpdateSubmissionStatusInput
  >,
  res: Response
) => {
  try {
    const result = await submissionService.updateSubmissionStatusIntoDB(
      req.params.submissionId as string,
      req.body,
      { email: res.locals.email }
    );

    res.status(200).json({
      success: true,
      message: "Submission status updated successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update submission status");
  }
};

// Delete submission
const deleteSubmission = async (
  req: Request<{ submissionId: string }>,
  res: Response
) => {
  try {
    const result = await submissionService.deleteSubmissionFromDB(
      req.params.submissionId as string,
      { email: res.locals.email }
    );

    res.status(200).json({
      success: true,
      message: "Submission deleted successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to delete submission");
  }
};

const submissionController = {
  createSubmission,
  getMySubmissions,
  getAllSubmissions,
  getSubmission,
  updateSubmission,
  updateSubmissionStatus,
  deleteSubmission,
};

export default submissionController;
