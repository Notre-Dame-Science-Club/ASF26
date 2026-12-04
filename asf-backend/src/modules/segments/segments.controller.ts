import type { Request, Response } from "express";
import type {
  CreateSegmentInput,
  SubSegmentInput,
  UpdateSubSegmentInput,
} from "./segments.interface.js";
import segmentsService from "./segments.service.js";
import { sendError } from "../../utils/sendError.js";

export const getSegments = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const segments = await segmentsService.getSegmentsFromDB();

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
      req.params.id,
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

const segmentsController = {
  getSegments,
  createSegment,
  createSubSegment,
  updateSubSegment,
};

export default segmentsController;
