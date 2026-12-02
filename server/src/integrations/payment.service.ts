import Stripe from 'stripe';
import { env } from '../config/env';

export interface CreatedPayment {
  paymentIntentId: string;
  clientSecret: string;
}

export interface PaymentEvent {
  type: 'succeeded' | 'failed';
  paymentIntentId: string;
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
  /** Checks the signature. Returns null for events we do not care about. */
  verifyWebhook(rawBody: Buffer, signature: string): PaymentEvent | null;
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

  verifyWebhook(rawBody: Buffer, signature: string): PaymentEvent | null {
    const event = this.stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET
    );
    switch (event.type) {
      case 'payment_intent.succeeded':
        return { type: 'succeeded', paymentIntentId: event.data.object.id };
      case 'payment_intent.payment_failed':
        return { type: 'failed', paymentIntentId: event.data.object.id };
      default:
        return null;
    }
  }
}
