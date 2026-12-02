import { Schema, model } from 'mongoose';
import { SessionCategory } from '../constants';
import type { IInstructorProfile } from '../interfaces/instructor.interface';

const profileSchema = new Schema<IInstructorProfile>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, required: true, trim: true, maxlength: 100 },
    bio: { type: String, required: true, trim: true, maxlength: 1500 },
    expertise: { type: [String], enum: Object.values(SessionCategory), required: true },
    experienceYears: { type: Number, required: true, min: 0, max: 60 },
    languages: { type: [String], required: true },
    education: { type: String, trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

export const InstructorProfileModel = model<IInstructorProfile>('InstructorProfile', profileSchema);
