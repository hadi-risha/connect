import express, { Router } from 'express';
import { WebhookController } from '../controllers/WebhookController';
import { container } from '../container';

const controller = new WebhookController(container.paymentService, container.bookingService);

export const webhookRouter = Router();

// Stripe signs the exact bytes it sends, so this route must get the raw body, not parsed JSON.
webhookRouter.post('/stripe', express.raw({ type: 'application/json' }), controller.stripe);
