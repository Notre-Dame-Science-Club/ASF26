export interface FormFieldInput {
  key: string;
  label: string;
  type?: string;
  required?: boolean;
  options?: string[];
}

export interface CreateSegmentInput {
  name: string;
  description: string;
  image?: string;
}

export interface SubSegmentInput {
  segmentName: string;
  name: string;
  description?: string;
  registrationFee: number;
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
