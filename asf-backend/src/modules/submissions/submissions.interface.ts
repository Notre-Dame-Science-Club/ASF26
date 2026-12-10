export interface CreateSubmissionInput {
  registrationId: string;
  roundType: string;
  roundKey?: string;
  title: string;
  description?: string;
  submissionURL: string;
  links?: { label: string; url: string }[];
}

export interface UpdateSubmissionInput {
  title?: string;
  description?: string;
  submissionURL?: string;
  links?: { label: string; url: string }[];
}

export interface UpdateSubmissionStatusInput {
  submissionStatus: "pending" | "under_review" | "accepted" | "rejected";
}

export interface SubmissionIdentity {
  email: string;
}