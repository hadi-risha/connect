import axios from 'axios';
import { get } from '@/lib/http';

interface UploadAuth { token: string; expire: number; signature: string; publicKey: string; urlEndpoint: string }

export const MAX_FILE_MB = 8;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp'];

/** Returns a sentence about what is wrong with the file, or null when it is fine. */
export function checkImage(file: File): string | null {
  if (!ACCEPTED.includes(file.type)) return 'Please choose a JPG, PNG or WebP picture.';
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `That picture is bigger than ${MAX_FILE_MB} MB.`;
  return null;
}

/** Shrinks big photos in the browser first, so uploads are quick and storage stays small. */
async function shrink(file: File, maxSide: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  if (scale === 1 && file.size < 400 * 1024) return file;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/webp', 0.85));
  return blob ?? file;
}

/** Uploads straight to ImageKit with a short-lived signature from our server. Returns the picture's address. */
export async function uploadImage(file: File, opts: { folder: string; maxSide?: number }): Promise<string> {
  const problem = checkImage(file);
  if (problem) throw new Error(problem);
  const [auth, blob] = await Promise.all([get<UploadAuth>('/users/me/upload-auth'), shrink(file, opts.maxSide ?? 1600)]);
  const form = new FormData();
  form.append('file', blob, file.name.replace(/\.\w+$/, '') + (blob.type === 'image/webp' ? '.webp' : ''));
  form.append('fileName', file.name);
  form.append('publicKey', auth.publicKey);
  form.append('signature', auth.signature);
  form.append('expire', String(auth.expire));
  form.append('token', auth.token);
  form.append('folder', `/connect/${opts.folder}`);
  form.append('useUniqueFileName', 'true');
  try {
    const res = await axios.post<{ url: string }>('https://upload.imagekit.io/api/v1/files/upload', form);
    return res.data.url;
  } catch {
    throw new Error('The picture could not be uploaded. Please try again.');
  }
}

/** A smaller version of an ImageKit picture, resized on their side. */
export const thumb = (url: string | undefined, width: number) =>
  url && url.includes('ik.imagekit.io') ? `${url}${url.includes('?') ? '&' : '?'}tr=w-${width},q-80` : url;
