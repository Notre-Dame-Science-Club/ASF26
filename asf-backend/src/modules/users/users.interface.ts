export interface CreateUserInput  {
  name: string;
  email: string;
  institution?: string;
  profilePicture?: string;
  applicabilityTags?: string[];
};