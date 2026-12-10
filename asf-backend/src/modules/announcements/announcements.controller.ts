import type { Request, Response } from "express";
import type { CreateAnnouncementInput } from "./announcements.interface.js";
import announcementsService from "./announcements.service.js";
import { sendError } from "../../utils/sendError.js";

export const getAnnouncements = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const announcements = await announcementsService.getAnnouncementsFromDB();

    res.status(200).send({
      success: true,
      message: "Announcements fetched successfully",
      data: announcements,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch announcements");
  }
};

export const createAnnouncement = async (
  req: Request<{}, {}, CreateAnnouncementInput>,
  res: Response
): Promise<void> => {
  try {
    const announcement = await announcementsService.createAnnouncementIntoDB(
      req.body,
      res.locals.email
    );

    res.status(201).send({
      success: true,
      message: "Announcement created successfully",
      data: announcement,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create announcement");
  }
};

const announcementsController = {
  getAnnouncements,
  createAnnouncement,
};

export default announcementsController;
