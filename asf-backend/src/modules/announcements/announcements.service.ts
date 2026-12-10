import Announcement from "../../models/announcement.model.js";
import AppError from "../../utils/appError.js";
import type { CreateAnnouncementInput } from "./announcements.interface.js";

const getAnnouncementsFromDB = async () => {
  const announcements = await Announcement.find({
    publishedAt: { $lte: new Date() },
  })
    .sort({ publishedAt: -1 })
    .limit(50)
    .lean();

  return announcements;
};

const createAnnouncementIntoDB = async (
  input: CreateAnnouncementInput,
  adminEmail: string
) => {
  const title = typeof input?.title === "string" ? input.title.trim() : "";
  const content = typeof input?.content === "string" ? input.content.trim() : "";

  if (!title || !content) {
    throw new AppError("Title and content are required", 400);
  }

  const announcement = await Announcement.create({
    title,
    content,
    createdBy: adminEmail,
    publishedAt: new Date(),
  });

  return announcement;
};

const announcementsService = {
  getAnnouncementsFromDB,
  createAnnouncementIntoDB,
};

export default announcementsService;
