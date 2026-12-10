export interface FormFieldInput {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: string[];
}

export interface CreateSegmentInput {
  slug: string;
  name: string;
  subtitle: string;
  tagline: string;
  order: number;
  logoUrl: string;
  generalPolicy?: string;
  isVisible?: boolean;
}

export interface UpdateSegmentInput {
  name?: string;
  subtitle?: string;
  tagline?: string;
  order?: number;
  logoUrl?: string;
  generalPolicy?: string;
  isVisible?: boolean;
}

export interface SubSegmentInput {
  segmentName: string;
  name: string;
  description?: string;
  registrationFee: number;
  feeMode?: string;
  sameGender?: boolean;
  isActive?: boolean;
  registrationStart?: string;
  registrationEnd?: string;
  applicabilityTags?: string[];
  registrationType?: string;
  teamMin?: number;
  teamMax?: number;
  capacity?: number;
  formFields?: FormFieldInput[];
}

export type UpdateSubSegmentInput = Partial<SubSegmentInput>;
