export interface CreateRegistrationInput {
  subSegmentId: string;
  registrationType?: string;
  teamName?: string;
  teamMemberEmails?: string[];
  formResponses?: Record<string, unknown>;
  paymentMethod?: string;
  transactionId?: string;
}

export interface UpdateRegistrationStatusInput {
  status: string;
  rejectionReason?: string;
}

export interface RegistrationFilters {
  subSegment?: string;
  status?: string;
}
