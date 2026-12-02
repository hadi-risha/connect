import crypto from 'crypto';

export const sha256 = (value: string): string =>
  crypto.createHash('sha256').update(value).digest('hex');

export const randomToken = (bytes = 48): string => crypto.randomBytes(bytes).toString('hex');

/** 6 digit numeric code, generated with a CSPRNG. */
export const generateOtp = (): string => crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');

export const safeEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};
