export interface CreateSubmissionInput {
  registrationId: string;
  roundType: string;
  title: string;
  description?: string;
  submissionURL: string;
}

export interface UpdateSubmissionInput {
  title?: string;
  description?: string;
  submissionURL?: string;
}

export interface UpdateSubmissionStatusInput {
  submissionStatus: "pending" | "under_review" | "accepted" | "rejected";
}

export interface SubmissionIdentity {
  email: string;
}