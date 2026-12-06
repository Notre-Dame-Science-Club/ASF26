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

export const getAllSegments = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const segments = await segmentsService.getAllSegmentsFromDB();  
    res.status(200).send({
      success: true,
      message: "All segments fetched successfully",
      data: segments,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch all segments");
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

export const updateSegment = async (
  req: Request<{ id: string }, {}, CreateSegmentInput>,
  res: Response ): Promise<void> => {
  try {
    const segment = await segmentsService.updateSegmentIntoDB(
      req.params.id,
      req.body
    ); 
    console.log("Updated segment:", segment);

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
    await segmentsService.deleteSegmentFromDB(req.params.id); 

    res.status(200).send({
      success: true,
      message: "Segment deleted successfully",
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to delete segment");
  }
};

// sub segment controllers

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

export const deleteSubSegment = async (
  req: Request<{ id: string }>,
  res: Response
): Promise<void> => {
  try {
   const result = await segmentsService.deleteSubSegmentFromDB(req.params.id);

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
