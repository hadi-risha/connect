import { z } from 'zod';

const email = z.string().trim().toLowerCase().email('Enter a valid email address');

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password is too long')
  .regex(/[A-Za-z]/, 'Password needs at least one letter')
  .regex(/\d/, 'Password needs at least one number');

const code = z.string().regex(/^\d{6}$/, 'Enter the 6 digit code');

export const signupSchema = z.object({
  name: z.string().trim().min(2, 'Name is too short').max(60, 'Name is too long'),
  email,
  password,
  timezone: z.string().max(64).optional(),
});

export const verifyOtpSchema = z.object({ email, code });
export const emailOnlySchema = z.object({ email });
export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password').max(72, 'Password is too long') });
export const resetPasswordSchema = z.object({ email, code, newPassword: password });

export type SignupDto = z.infer<typeof signupSchema>;
export type VerifyOtpDto = z.infer<typeof verifyOtpSchema>;
export type LoginDto = z.infer<typeof loginSchema>;
export type ResetPasswordDto = z.infer<typeof resetPasswordSchema>;
