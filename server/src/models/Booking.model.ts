import { Schema, model } from 'mongoose';
import { AttendanceStatus, BookingStatus, CancellationBy, PaymentStatus } from '../constants';
import type { IBooking } from '../interfaces/booking.interface';

const bookingSchema = new Schema<IBooking>(
  {
    sessionId: { type: Schema.Types.ObjectId, ref: 'Session', required: true },
    instructorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    startAt: { type: Date, required: true },
    endAt: { type: Date, required: true },
    amountCents: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },
    status: { type: String, enum: Object.values(BookingStatus), required: true },
    paymentStatus: {
      type: String,
      enum: Object.values(PaymentStatus),
      default: PaymentStatus.PENDING,
    },
    attendance: {
      type: String,
      enum: Object.values(AttendanceStatus),
      default: AttendanceStatus.PENDING,
    },
    paymentIntentId: { type: String, index: true, sparse: true },
    paidAt: Date,
    refundedCents: { type: Number, default: 0, min: 0 },
    attendedSeconds: { type: Number, default: 0, min: 0 },
    holdExpiresAt: Date,
    cancelledBy: { type: String, enum: Object.values(CancellationBy) },
    cancelReason: { type: String, maxlength: 500 },
    cancelledAt: Date,
  },
  { timestamps: true }
);

bookingSchema.index({ sessionId: 1, startAt: 1 });
bookingSchema.index({ studentId: 1, startAt: 1 });
bookingSchema.index({ instructorId: 1, startAt: 1 });

export const BookingModel = model<IBooking>('Booking', bookingSchema);
