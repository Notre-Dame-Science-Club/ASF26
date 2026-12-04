export interface CreateUserInput {
  name: string;
  phone: string;
  studentClass: string;
  institution: string;
  gender: string;
  bloodGroup: string;
  address: string;
  profilePicture?: string;
}

export interface UserIdentity {
  firebaseUid: string;
  email: string;
  emailVerified: boolean;
}
