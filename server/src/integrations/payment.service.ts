import Stripe from 'stripe';
import { env } from '../config/env';

export interface CreatedPayment {
  paymentIntentId: string;
  clientSecret: string;
}

export interface IPaymentService {
  createPayment(input: {
    amountCents: number;
    currency: string;
    bookingId: string;
    studentId: string;
  }): Promise<CreatedPayment>;
  /** Client secret of a payment that can still be completed, or null if it cannot. */
  getPayableSecret(paymentIntentId: string): Promise<string | null>;
  cancelPayment(paymentIntentId: string): Promise<void>;
  /** Returns the refund id. The idempotency key makes retries safe. */
  refund(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<string>;
  verifyWebhook(rawBody: Buffer, signature: string): Stripe.Event;
}

export class StripePaymentService implements IPaymentService {
  private readonly stripe = new Stripe(env.STRIPE_SECRET_KEY);

  async createPayment(input: {
    amountCents: number;
    currency: string;
    bookingId: string;
    studentId: string;
  }): Promise<CreatedPayment> {
    const intent = await this.stripe.paymentIntents.create(
      {
        amount: input.amountCents,
        currency: input.currency,
        // cards only, no redirects, so the checkout stays on our page
        automatic_payment_methods: { enabled: true, allow_redirects: 'never' },
        metadata: {
          app: 'connect-ltst',
          bookingId: input.bookingId,
          studentId: input.studentId,
        },
      },
      { idempotencyKey: `create_${input.bookingId}` }
    );
    return { paymentIntentId: intent.id, clientSecret: intent.client_secret as string };
  }

  async getPayableSecret(paymentIntentId: string): Promise<string | null> {
    const intent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
    const open = ['requires_payment_method', 'requires_confirmation', 'requires_action'];
    return open.includes(intent.status) ? intent.client_secret : null;
  }

  async cancelPayment(paymentIntentId: string): Promise<void> {
    await this.stripe.paymentIntents.cancel(paymentIntentId);
  }

  async refund(
    paymentIntentId: string,
    amountCents: number,
    idempotencyKey: string
  ): Promise<string> {
    const refund = await this.stripe.refunds.create(
      { payment_intent: paymentIntentId, amount: amountCents },
      { idempotencyKey }
    );
    return refund.id;
  }

  verifyWebhook(rawBody: Buffer, signature: string): Stripe.Event {
    return this.stripe.webhooks.constructEvent(rawBody, signature, env.STRIPE_WEBHOOK_SECRET);
  }
}
