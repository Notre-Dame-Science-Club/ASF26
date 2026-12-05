
export interface CreateReferralCodeInput {
  applicationId: string;
}

export interface UpdateReferralCodeStatusInput {
  isActive: boolean;
}

export interface ReferralCodeIdentity {
  email: string;
}

export interface ValidateReferralCodeResponse {
  isValid: boolean;
  referralType?: "cr" | "dr" | "club_partner";
}
