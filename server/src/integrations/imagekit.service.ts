import crypto, { randomUUID } from 'crypto';
import { env } from '../config/env';

export interface UploadAuth {
  token: string;
  expire: number;
  signature: string;
  publicKey: string;
  urlEndpoint: string;
}

export interface IImageKitService {
  /** Short-lived credentials so the browser can upload straight to ImageKit. */
  getUploadAuth(): UploadAuth;
  /** True only for URLs served from our own ImageKit account. */
  isOwnUrl(url: string): boolean;
}

const AUTH_TTL_SECONDS = 30 * 60;

export class ImageKitService implements IImageKitService {
  getUploadAuth(): UploadAuth {
    const token = randomUUID();
    const expire = Math.floor(Date.now() / 1000) + AUTH_TTL_SECONDS;
    const signature = crypto
      .createHmac('sha1', env.IMAGEKIT_PRIVATE_KEY)
      .update(token + expire)
      .digest('hex');

    return {
      token,
      expire,
      signature,
      publicKey: env.IMAGEKIT_PUBLIC_KEY,
      urlEndpoint: env.IMAGEKIT_URL_ENDPOINT,
    };
  }

  isOwnUrl(url: string): boolean {
    const base = env.IMAGEKIT_URL_ENDPOINT.replace(/\/+$/, '');
    return url.startsWith(`${base}/`);
  }
}
