import type { Request, Response } from "express";
import type {
  CreateInstitutionInput,
  UpdateInstitutionInput,
} from "./institutions.interface.js";
import institutionsService from "./institutions.service.js";
import { sendError } from "../../utils/sendError.js";

export const getInstitutions = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const search = typeof req.query.search === "string" ? req.query.search : "";
    const institutions = await institutionsService.getInstitutionsFromDB(search);

    res.status(200).send({
      success: true,
      message: "Institutions fetched successfully",
      data: institutions,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to fetch institutions");
  }
};

export const createInstitution = async (
  req: Request<{}, {}, CreateInstitutionInput>,
  res: Response
): Promise<void> => {
  try {
    const { institution, created } =
      await institutionsService.createInstitutionIntoDB(req.body);

    res.status(created ? 201 : 200).send({
      success: true,
      message: created
        ? "Institution created successfully"
        : "Institution already exists",
      data: institution,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to create institution");
  }
};

export const updateInstitution = async (
  req: Request<{ id: string }, {}, UpdateInstitutionInput>,
  res: Response
): Promise<void> => {
  try {
    const institution = await institutionsService.updateInstitutionIntoDB(
      req.params.id as string,
      req.body
    );

    res.status(200).send({
      success: true,
      message: "Institution updated successfully",
      data: institution,
    });
  } catch (error: unknown) {
    sendError(res, error, "Failed to update institution");
  }
};

const institutionsController = {
  getInstitutions,
  createInstitution,
  updateInstitution,
};

export default institutionsController;
