export interface CreateUserInput {
  email?: string;
  name: string;
  phone: string;
  studentClass: string;
  institution: string;
  gender: string;
  bloodGroup: string;
  address: string;
  profilePicture?: string;
  division?: string; // Step 10
  district?: string; // Step 10
  whatsapp?: string | null; // Step 10, optional
  facebookUrl?: string | null; // Step 10, optional
  crdrCode?: string | null; // Step 9a: CR/DR promo code
  clubCode?: string | null; // Step 9a: Club Partner promo code
}

export interface UserIdentity {
  firebaseUid: string;
  email: string;
  emailVerified: boolean;
}
