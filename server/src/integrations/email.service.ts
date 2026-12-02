import { env, isProd } from '../config/env';
import { logger } from '../common/utils/logger';
import { OtpPurpose } from '../constants';

export interface IEmailService {
  sendOtp(to: string, name: string, code: string, purpose: OtpPurpose): Promise<void>;
  /** A plain message about something that happened in the app (booking, refund, ...). */
  sendNotice(to: string, name: string, subject: string, message: string): Promise<void>;
}

const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';

const COPY: Record<OtpPurpose, { subject: string; intro: string }> = {
  [OtpPurpose.SIGNUP]: {
    subject: 'Verify your Connect account',
    intro: 'Use this code to finish creating your account.',
  },
  [OtpPurpose.RESET_PASSWORD]: {
    subject: 'Reset your Connect password',
    intro: 'Use this code to set a new password.',
  },
};

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const frame = (body: string) => `
  <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px">
    <h2 style="color:#4f46e5;margin:0 0 16px">Connect</h2>
    ${body}
  </div>`;

const otpTemplate = (rawName: string, intro: string, code: string) =>
  frame(`
    <p>Hi ${escapeHtml(rawName)},</p>
    <p>${intro}</p>
    <p style="font-size:32px;letter-spacing:8px;font-weight:bold;margin:24px 0">${code}</p>
    <p style="color:#6b7280;font-size:13px">This code expires in 10 minutes. If you did not ask for it, you can ignore this email.</p>`);

const noticeTemplate = (rawName: string, message: string) =>
  frame(`
    <p>Hi ${escapeHtml(rawName)},</p>
    <p>${escapeHtml(message)}</p>
    <p style="color:#6b7280;font-size:13px">You can see the details in your Connect account.</p>`);

export class EmailService implements IEmailService {
  async sendOtp(to: string, name: string, code: string, purpose: OtpPurpose): Promise<void> {
    if (!isProd) logger.debug(`[dev] ${purpose} code for ${to}: ${code}`);

    const { subject, intro } = COPY[purpose];
    await this.deliver(to, name, subject, otpTemplate(name, intro, code));
  }

  async sendNotice(to: string, name: string, subject: string, message: string): Promise<void> {
    await this.deliver(to, name, subject, noticeTemplate(name, message));
  }

  private async deliver(to: string, name: string, subject: string, htmlContent: string) {
    const res = await fetch(BREVO_URL, {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'Connect', email: env.EMAIL_FROM },
        to: [{ email: to, name }],
        subject,
        htmlContent,
      }),
    });

    if (!res.ok) {
      logger.error(`Brevo rejected the email (${res.status}): ${await res.text()}`);
      throw new Error('Could not send email');
    }
  }
}
