
export type ApplicationType = "cr" | "dr" | "club_partner";

export type ApplicationStatus = "pending" | "approved" | "rejected";

export interface CreateApplicationInput {
  name: string;
  applicationType: ApplicationType;
  formResponses?: Record<string, unknown>;
}

export interface UpdateApplicationStatusInput {
  applicationStatus: ApplicationStatus;
}

export interface ApplicationIdentity {
  email: string;
  firebaseUid: string;
}
