import type { Request, Response } from 'express';
import { logger } from '../common/utils/logger';
import type { IPaymentService } from '../integrations/payment.service';
import type { IBookingService } from '../services/interfaces/IBookingService';

export class WebhookController {
  constructor(
    private readonly payments: IPaymentService,
    private readonly bookings: IBookingService
  ) {}

  stripe = async (req: Request, res: Response) => {
    const signature = req.headers['stripe-signature'];
    if (typeof signature !== 'string' || !Buffer.isBuffer(req.body)) {
      return res.status(400).json({ success: false, message: 'Missing signature' });
    }

    let event;
    try {
      event = this.payments.verifyWebhook(req.body, signature);
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid signature' });
    }

    try {
      if (event) await this.bookings.handlePaymentEvent(event);
    } catch (err) {
      logger.error('Webhook handling failed', err);
      // a non-2xx answer makes Stripe send the event again later
      return res.status(500).json({ success: false, message: 'Could not process event' });
    }
    return res.json({ received: true });
  };
}
