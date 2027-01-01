import type { Request, Response } from "express";
import type {
  CreateSegmentInput,
  SubSegmentInput,
  UpdateSegmentInput,
  UpdateSubSegmentInput,
} from "./segments.interface.js";
import segmentsService from "./segments.service.js";
import { getPublicContent } from "./content.service.js";
import { sendError } from "../../utils/sendError.js";

export const getSegments = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    // Step 11: content mode. Server computes registrationOpen; short cache so admin edits show within a minute.
    const segments = await getPublicContent();

    res.set("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
    res.status(200).send({
      success: true,
      message: "Segments fetched successfully",
      data: segments,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch segments");
  }
};

export const createSegment = async (
  req: Request<{}, {}, CreateSegmentInput>,
  res: Response
): Promise<void> => {
  try {
    const segment = await segmentsService.createSegmentIntoDB(req.body);

    res.status(201).send({
      success: true,
      message: "Segment created successfully",
      data: segment,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create segment");
  }
};

export const createSubSegment = async (
  req: Request<{}, {}, SubSegmentInput>,
  res: Response
): Promise<void> => {
  try {
    const subSegment = await segmentsService.createSubSegmentIntoDB(req.body);

    res.status(201).send({
      success: true,
      message: "Sub-segment created successfully",
      data: subSegment,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create sub-segment");
  }
};

export const updateSubSegment = async (
  req: Request<{ id: string }, {}, UpdateSubSegmentInput>,
  res: Response
): Promise<void> => {
  try {
    const subSegment = await segmentsService.updateSubSegmentIntoDB(
      req.params.id as string,
      req.body
    );

    res.status(200).send({
      success: true,
      message: "Sub-segment updated successfully",
      data: subSegment,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update sub-segment");
  }
};

export const getAllSegments = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const segments = await segmentsService.getAllSegmentsFromDB();

    res.status(200).send({
      success: true,
      message: "Segments fetched successfully",
      data: segments,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch segments");
  }
};

export const updateSegment = async (
  req: Request<{ id: string }, {}, UpdateSegmentInput>,
  res: Response
): Promise<void> => {
  try {
    const segment = await segmentsService.updateSegmentIntoDB(
      req.params.id as string,
      req.body
    );

    res.status(200).send({
      success: true,
      message: "Segment updated successfully",
      data: segment,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update segment");
  }
};

export const deleteSegment = async (
  req: Request<{ id: string }>,
  res: Response
): Promise<void> => {
  try {
    const result = await segmentsService.deleteSegmentFromDB(
      req.params.id as string
    );

    res.status(200).send({
      success: true,
      message: "Segment deleted successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to delete segment");
  }
};

export const deleteSubSegment = async (
  req: Request<{ id: string }>,
  res: Response
): Promise<void> => {
  try {
    const result = await segmentsService.deleteSubSegmentFromDB(
      req.params.id as string
    );

    res.status(200).send({
      success: true,
      message: "Sub-segment deleted successfully",
      data: result,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to delete sub-segment");
  }
};

const segmentsController = {
  getSegments,
  getAllSegments,
  createSegment,
  updateSegment,
  deleteSegment,
  createSubSegment,
  updateSubSegment,
  deleteSubSegment,
};

export default segmentsController;
