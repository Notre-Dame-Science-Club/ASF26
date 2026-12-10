export interface CreateInstitutionInput {
  name: string;
}

export interface UpdateInstitutionInput {
  name?: string;
  aliases?: string[];
  isVerified?: boolean;
}
