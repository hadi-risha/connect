import { Schema, model } from 'mongoose';
import { AuthProvider, Role } from '../constants';
import type { IUser } from '../interfaces/user.interface';

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, select: false },
    role: { type: String, enum: Object.values(Role), default: Role.STUDENT },
    providers: { type: [String], enum: Object.values(AuthProvider), default: [] },
    googleId: { type: String, unique: true, sparse: true },
    avatarUrl: String,
    bio: { type: String, maxlength: 300 },
    isVerified: { type: Boolean, default: false },
    isBlocked: { type: Boolean, default: false },
    blockReason: { type: String, maxlength: 300 },
    blockedAt: Date,
    instructorApproved: { type: Boolean, default: false },
    timezone: { type: String, default: 'UTC' },
    lastLoginAt: Date,
    lastSeenAt: Date,
  },
  { timestamps: true }
);

export const UserModel = model<IUser>('User', userSchema);
