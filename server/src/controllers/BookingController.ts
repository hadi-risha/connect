import type { Request, Response } from 'express';
import { env } from '../config/env';
import type { IBookingService } from '../services/interfaces/IBookingService';
import { listBookingsQuerySchema, listStudentsQuerySchema } from '../validators/booking.validator';

export class BookingController {
  constructor(private readonly bookings: IBookingService) {}

  create = async (req: Request, res: Response) => {
    const result = await this.bookings.create(req.user!.id, req.body);
    res.status(201).json({
      success: true,
      message: 'Seat held. Complete the payment to confirm your booking',
      data: result,
    });
  };

  /** The publishable key is meant for browsers, so the client asks for it instead of keeping its own copy. */
  paymentConfig = (_req: Request, res: Response) => {
    res.json({ success: true, data: { publishableKey: env.STRIPE_PUBLISHABLE_KEY } });
  };

  mine = async (req: Request, res: Response) => {
    const query = listBookingsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.bookings.listForStudent(req.user!.id, query) });
  };

  detail = async (req: Request, res: Response) => {
    const booking = await this.bookings.getById(req.user!, String(req.params.id));
    res.json({ success: true, data: { booking } });
  };

  cancelPreview = async (req: Request, res: Response) => {
    const refund = await this.bookings.previewCancel(req.user!, String(req.params.id));
    res.json({ success: true, data: { refund } });
  };

  cancel = async (req: Request, res: Response) => {
    const result = await this.bookings.cancel(req.user!, String(req.params.id), req.body.reason);
    const refunded = result.refund.refundCents > 0;
    res.json({
      success: true,
      message: refunded ? 'Booking cancelled and your refund is on its way' : 'Booking cancelled',
      data: result,
    });
  };

  // ---- instructor ----

  instructorList = async (req: Request, res: Response) => {
    const query = listBookingsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.bookings.listForInstructor(req.user!.id, query) });
  };

  earnings = async (req: Request, res: Response) => {
    res.json({ success: true, data: { earnings: await this.bookings.earnings(req.user!.id) } });
  };

  students = async (req: Request, res: Response) => {
    const { page, limit } = listStudentsQuerySchema.parse(req.query);
    res.json({ success: true, data: await this.bookings.listStudents(req.user!.id, page, limit) });
  };
}
