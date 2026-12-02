import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { config } from '@/config';
import type { ApiErrorBody, ApiEnvelope, AuthPayload } from '@/types/api';

/** The access token lives in memory only. The refresh token is an httpOnly cookie. */
let accessToken: string | null = null;
let onSessionLost: (() => void) | null = null;
let onTokenRefreshed: ((p: AuthPayload) => void) | null = null;

export const setAccessToken = (t: string | null) => {
  accessToken = t;
};
export const getAccessToken = () => accessToken;
export const bindAuthEvents = (lost: () => void, refreshed: (p: AuthPayload) => void) => {
  onSessionLost = lost;
  onTokenRefreshed = refreshed;
};

export const http = axios.create({ baseURL: config.apiUrl, withCredentials: true });

http.interceptors.request.use((req) => {
  if (accessToken) req.headers.Authorization = `Bearer ${accessToken}`;
  return req;
});

let refreshing: Promise<AuthPayload> | null = null;

export function refreshSession(): Promise<AuthPayload> {
  // Several requests can fail at once; they all wait for the same refresh call.
  refreshing ??= axios
    .post<ApiEnvelope<AuthPayload>>(`${config.apiUrl}/auth/refresh`, null, { withCredentials: true })
    .then((r) => {
      accessToken = r.data.data.accessToken;
      onTokenRefreshed?.(r.data.data);
      return r.data.data;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Retriable = InternalAxiosRequestConfig & { _retried?: boolean };

http.interceptors.response.use(
  (res) => res,
  async (error: AxiosError<ApiErrorBody>) => {
    const original = error.config as Retriable | undefined;
    const isAuthCall = original?.url?.startsWith('/auth/');
    if (error.response?.status === 401 && original && !original._retried && !isAuthCall) {
      original._retried = true;
      try {
        await refreshSession();
        return http(original);
      } catch {
        accessToken = null;
        onSessionLost?.();
      }
    }
    return Promise.reject(error);
  }
);

/** One readable sentence for any error, plus per-field messages when the server sent them. */
export function errorInfo(err: unknown): { message: string; code?: string; fields: Record<string, string> } {
  if (axios.isAxiosError<ApiErrorBody>(err)) {
    const body = err.response?.data;
    const fields: Record<string, string> = {};
    body?.details?.forEach((d) => {
      fields[d.field] ??= d.message;
    });
    return {
      message:
        body?.message ??
        (err.code === 'ERR_NETWORK' ? 'Cannot reach the server. Check your connection.' : 'Something went wrong'),
      code: body?.code,
      fields,
    };
  }
  return { message: 'Something went wrong', fields: {} };
}

export async function get<T>(url: string, params?: object): Promise<T> {
  return (await http.get<ApiEnvelope<T>>(url, { params })).data.data;
}
export async function post<T>(url: string, body?: object): Promise<ApiEnvelope<T>> {
  return (await http.post<ApiEnvelope<T>>(url, body)).data;
}
export async function patch<T>(url: string, body?: object): Promise<ApiEnvelope<T>> {
  return (await http.patch<ApiEnvelope<T>>(url, body)).data;
}
export async function del<T>(url: string): Promise<ApiEnvelope<T>> {
  return (await http.delete<ApiEnvelope<T>>(url)).data;
}
