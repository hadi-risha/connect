export enum Role {
  STUDENT = 'student',
  INSTRUCTOR = 'instructor',
  ADMIN = 'admin',
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
  bio?: string;
  isVerified: boolean;
  instructorApproved: boolean;
  timezone: string;
  providers: string[];
}

export interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export interface ApiErrorBody {
  success: false;
  message: string;
  code?: string;
  details?: { field: string; message: string }[];
}

export interface AuthPayload {
  accessToken: string;
  user: User;
}
