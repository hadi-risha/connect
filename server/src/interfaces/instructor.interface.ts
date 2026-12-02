import type { Types } from 'mongoose';
import type { InstructorApplicationStatus, SessionCategory } from '../constants';

/** The details an instructor is judged on and later shows on their public profile. */
export interface InstructorDetails {
  headline: string;
  bio: string;
  expertise: SessionCategory[];
  experienceYears: number;
  languages: string[];
  education?: string;
}

export interface IInstructorApplication extends InstructorDetails {
  userId: Types.ObjectId;
  status: InstructorApplicationStatus;
  rejectionReason?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IInstructorProfile extends InstructorDetails {
  userId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export interface ApplicantSummary {
  _id: string;
  name: string;
  email: string;
  avatarUrl?: string;
}

/** Application as the admin sees it in the review list. */
export interface ApplicationListItem extends Omit<IInstructorApplication, 'userId'> {
  _id: string;
  applicant: ApplicantSummary;
}

export interface PublicInstructor {
  id: string;
  name: string;
  avatarUrl?: string;
  timezone: string;
  profile: InstructorDetails;
}
