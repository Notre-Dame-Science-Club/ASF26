
import type { Request, Response } from "express";

import EmailLogsService from "./emailLogs.service.js";
import { sendError } from "../../utils/sendError.js";

// Gets all email logs
const getAllEmailLogs = async (req: Request, res: Response) => {
  try {
    const result = await EmailLogsService.getAllEmailLogsFromDB();

    return res.status(200).json({
      success: true,
      message: "Email logs retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to retrieve email logs");
  }
};

// Gets a single email log
const getEmailLog = async (req: Request, res: Response) => {
  try {
    const result = await EmailLogsService.getEmailLogFromDB(
      req.params.emailLogId as string
    );

    return res.status(200).json({
      success: true,
      message: "Email log retrieved successfully",
      data: result,
    });
  } catch (error: unknown) {
    return sendError(res, error, "Failed to retrieve email log");
  }
};

const EmailLogsController = {
  getAllEmailLogs,
  getEmailLog,
};

export default EmailLogsController;
