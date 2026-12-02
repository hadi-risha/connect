import { Schema, model } from 'mongoose';
import { InstructorApplicationStatus, SessionCategory } from '../constants';
import type { IInstructorApplication } from '../interfaces/instructor.interface';

const applicationSchema = new Schema<IInstructorApplication>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    headline: { type: String, required: true, trim: true, maxlength: 100 },
    bio: { type: String, required: true, trim: true, maxlength: 1500 },
    expertise: { type: [String], enum: Object.values(SessionCategory), required: true },
    experienceYears: { type: Number, required: true, min: 0, max: 60 },
    languages: { type: [String], required: true },
    education: { type: String, trim: true, maxlength: 300 },
    status: {
      type: String,
      enum: Object.values(InstructorApplicationStatus),
      default: InstructorApplicationStatus.PENDING,
      index: true,
    },
    rejectionReason: { type: String, maxlength: 500 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true }
);

export const InstructorApplicationModel = model<IInstructorApplication>(
  'InstructorApplication',
  applicationSchema
);
