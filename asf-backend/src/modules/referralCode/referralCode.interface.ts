
export interface UpdateReferralCodeStatusInput {
  isActive: boolean;
}

export interface ReferralCodeIdentity {
  email: string;
}

export interface ValidateReferralCodeResponse {
  valid: boolean;
  kind?: "crdr" | "club";
}
