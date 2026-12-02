import { Types, type HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { BUSINESS } from '../config/business';
import {
  AttendanceStatus,
  BookingStatus,
  CancellationBy,
  PaymentStatus,
  Role,
  SessionStatus,
  StatusCodes,
} from '../constants';
import type { IPaymentService, PaymentEvent } from '../integrations/payment.service';
import type { AuthUser } from '../interfaces/auth.interface';
import type {
  BookingRow,
  BookingView,
  EarningsSummary,
  IBooking,
  StudentOverview,
} from '../interfaces/booking.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { ISession } from '../interfaces/session.interface';
import { slotKey, type IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { ISessionRepository } from '../repositories/interfaces/ISessionRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { calculateRefund, type RefundDecision } from '../utils/refundPolicy';
import type { CreateBookingDto, ListBookingsQueryDto } from '../validators/booking.validator';
import type { CancelResult, CreatedBooking, IBookingService } from './interfaces/IBookingService';
import type { ISlotService } from './interfaces/ISlotService';

type BookingDoc = HydratedDocument<IBooking>;
type SessionDoc = HydratedDocument<ISession>;

const MINUTE_MS = 60_000;

export class BookingService implements IBookingService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly sessions: ISessionRepository,
    private readonly users: IUserRepository,
    private readonly slots: ISlotService,
    private readonly payments: IPaymentService
  ) {}

  // ---------------------------------------------------------------- create

  async create(studentId: string, dto: CreateBookingDto): Promise<CreatedBooking> {
    const session = await this.sessions.findById(dto.sessionId);
    if (!session || session.status !== SessionStatus.ACTIVE) {
      throw ApiError.notFound('Session not found');
    }
    const instructor = await this.users.findById(session.instructorId.toString());
    if (!instructor || instructor.role !== Role.INSTRUCTOR || instructor.isBlocked) {
      throw ApiError.notFound('Session not found');
    }

    // Is this a real slot, with a free seat and no clash for either side?
    const slot = await this.slots.getBookableSlot(session, dto.startAt, studentId);

    const booking = await this.bookings.create({
      sessionId: session._id,
      instructorId: session.instructorId,
      studentId: new Types.ObjectId(studentId),
      startAt: new Date(slot.startAt),
      endAt: new Date(slot.endAt),
      amountCents: session.priceCents,
      currency: session.currency,
      status: BookingStatus.PENDING_PAYMENT,
      paymentStatus: PaymentStatus.PENDING,
      attendance: AttendanceStatus.PENDING,
      refundedCents: 0,
      attendedSeconds: 0,
      holdExpiresAt: new Date(Date.now() + BUSINESS.SEAT_HOLD_MINUTES * MINUTE_MS),
    });

    // Two students can pass the check above at the same moment. The earlier booking wins.
    await this.dropIfLostRace(booking, session);

    let clientSecret: string;
    try {
      const payment = await this.payments.createPayment({
        amountCents: booking.amountCents,
        currency: booking.currency,
        bookingId: booking.id,
        studentId,
      });
      booking.paymentIntentId = payment.paymentIntentId;
      await booking.save();
      clientSecret = payment.clientSecret;
    } catch (err) {
      logger.error('Could not start payment', err);
      await this.bookings.deleteById(booking.id);
      throw new ApiError(
        StatusCodes.BAD_GATEWAY,
        'We could not start the payment. Please try again',
        'PAYMENT_UNAVAILABLE'
      );
    }

    return { booking: await this.viewOrThrow(booking.id), clientSecret };
  }

  // ----------------------------------------------------------------- reads

  async getById(actor: AuthUser, bookingId: string): Promise<BookingView> {
    const row = await this.rowOrThrow(bookingId);
    this.assertCanSee(actor, row);

    const view = (await this.enrich([row]))[0];
    if (row.status === BookingStatus.PENDING_PAYMENT && actor.id === row.student._id) {
      const doc = await this.bookings.findById(bookingId);
      if (doc?.paymentIntentId && doc.holdExpiresAt && doc.holdExpiresAt > new Date()) {
        view.clientSecret =
          (await this.payments.getPayableSecret(doc.paymentIntentId)) ?? undefined;
      }
    }
    return view;
  }

  async listForStudent(
    studentId: string,
    query: ListBookingsQueryDto
  ): Promise<PaginatedResult<BookingView>> {
    const result = await this.bookings.listDetailed({
      party: 'student',
      userId: studentId,
      ...query,
    });
    return { ...result, items: await this.enrich(result.items) };
  }

  async listForInstructor(
    instructorId: string,
    query: ListBookingsQueryDto
  ): Promise<PaginatedResult<BookingView>> {
    const result = await this.bookings.listDetailed({
      party: 'instructor',
      userId: instructorId,
      ...query,
    });
    return { ...result, items: await this.enrich(result.items) };
  }

  earnings(instructorId: string): Promise<EarningsSummary> {
    return this.bookings.earnings(instructorId);
  }

  listStudents(
    instructorId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<StudentOverview>> {
    return this.bookings.listStudentsOf(instructorId, page, limit);
  }

  // ---------------------------------------------------------------- cancel

  async previewCancel(actor: AuthUser, bookingId: string): Promise<RefundDecision> {
    const booking = await this.getCancellable(actor, bookingId);
    return calculateRefund({
      by: this.cancelledBy(actor),
      amountCents: booking.amountCents,
      startAt: booking.startAt,
    });
  }

  async cancel(actor: AuthUser, bookingId: string, reason?: string): Promise<CancelResult> {
    const booking = await this.getCancellable(actor, bookingId);
    const by = this.cancelledBy(actor);

    if (by !== CancellationBy.STUDENT && !reason) {
      throw ApiError.badRequest('Please give a reason for the cancellation', 'REASON_REQUIRED');
    }

    // An unpaid booking has no money to return, just free the seat.
    if (booking.status === BookingStatus.PENDING_PAYMENT) {
      await this.cancelUnpaid(booking, by, reason ?? 'Cancelled by the student');
      return {
        booking: await this.viewOrThrow(bookingId),
        refund: calculateRefund({ by, amountCents: 0, startAt: booking.startAt }),
      };
    }

    const refund = calculateRefund({
      by,
      amountCents: booking.amountCents,
      startAt: booking.startAt,
    });
    const cancelFields = {
      status: BookingStatus.CANCELLED,
      cancelledBy: by,
      cancelReason: reason,
      cancelledAt: new Date(),
    };

    // Claim the cancellation first. If another request got there already, stop here:
    // this is what guarantees the refund is paid only once.
    const claimed = await this.bookings.transition(
      bookingId,
      BookingStatus.CONFIRMED,
      cancelFields
    );
    if (!claimed) throw ApiError.conflict('This booking was already changed', 'ALREADY_CHANGED');

    if (refund.refundCents > 0) {
      try {
        await this.payments.refund(
          claimed.paymentIntentId as string,
          refund.refundCents,
          `refund_${bookingId}`
        );
      } catch (err) {
        logger.error(`Refund failed for booking ${bookingId}`, err);
        // Put everything back so nothing is half done, the user can simply retry.
        await this.bookings.transition(bookingId, BookingStatus.CANCELLED, {
          $set: { status: BookingStatus.CONFIRMED },
          $unset: { cancelledBy: 1, cancelReason: 1, cancelledAt: 1 },
        });
        throw new ApiError(
          StatusCodes.BAD_GATEWAY,
          'We could not process the refund, so nothing was changed. Please try again',
          'REFUND_FAILED'
        );
      }

      await this.bookings.updateById(bookingId, {
        refundedCents: refund.refundCents,
        paymentStatus:
          refund.refundCents >= booking.amountCents
            ? PaymentStatus.REFUNDED
            : PaymentStatus.PARTIALLY_REFUNDED,
      });
    }

    return { booking: await this.viewOrThrow(bookingId), refund };
  }

  // -------------------------------------------------------------- payments

  async handlePaymentEvent(event: PaymentEvent): Promise<void> {
    const booking = await this.bookings.findByPaymentIntentId(event.paymentIntentId);
    if (!booking) return; // not one of ours

    if (event.type === 'failed') {
      if (booking.status === BookingStatus.PENDING_PAYMENT) {
        // the hold stays, so the student can try another card until it runs out
        await this.bookings.updateById(booking.id, { paymentStatus: PaymentStatus.FAILED });
      }
      return;
    }

    switch (booking.status) {
      case BookingStatus.CONFIRMED:
      case BookingStatus.COMPLETED:
        return; // Stripe resent the event

      case BookingStatus.PENDING_PAYMENT: {
        if (booking.holdExpiresAt && booking.holdExpiresAt < new Date()) {
          // Paid after the hold ended. Keep the booking only if the seat is still free.
          if (!(await this.seatStillFree(booking))) {
            await this.refundLatePayment(
              booking,
              'The slot was taken while the payment was processing'
            );
            return;
          }
        }
        await this.bookings.transition(booking.id, BookingStatus.PENDING_PAYMENT, {
          $set: {
            status: BookingStatus.CONFIRMED,
            paymentStatus: PaymentStatus.SUCCEEDED,
            paidAt: new Date(),
          },
          $unset: { holdExpiresAt: 1 },
        });
        return;
      }

      case BookingStatus.CANCELLED:
        // Cancelled (hold expired) but the money arrived anyway: give it back in full.
        if (
          booking.paymentStatus === PaymentStatus.PENDING ||
          booking.paymentStatus === PaymentStatus.FAILED
        ) {
          await this.refundLatePayment(booking, 'Payment arrived after the booking was cancelled');
        }
        return;
    }
  }

  // ------------------------------------------------------ background work

  async expireStaleHolds(): Promise<number> {
    const stale = await this.bookings.findExpiredHolds(100);
    let released = 0;
    for (const booking of stale) {
      const done = await this.cancelUnpaid(
        booking,
        CancellationBy.SYSTEM,
        'Payment was not completed in time'
      );
      if (done) released++;
    }
    return released;
  }

  completeFinished(): Promise<number> {
    return this.bookings.completeFinished();
  }

  // --------------------------------------------------------------- helpers

  private cancelledBy(actor: AuthUser): CancellationBy {
    if (actor.role === Role.ADMIN) return CancellationBy.ADMIN;
    return actor.role === Role.INSTRUCTOR ? CancellationBy.INSTRUCTOR : CancellationBy.STUDENT;
  }

  /** Loads a booking the actor may cancel, or explains why not. */
  private async getCancellable(actor: AuthUser, bookingId: string): Promise<BookingDoc> {
    const booking = await this.bookings.findById(bookingId);
    const isOwner =
      booking &&
      (booking.studentId.toString() === actor.id || booking.instructorId.toString() === actor.id);
    // 404 rather than 403 so ids of other people's bookings are not revealed
    if (!booking || (!isOwner && actor.role !== Role.ADMIN))
      throw ApiError.notFound('Booking not found');

    if (booking.status === BookingStatus.CANCELLED || booking.status === BookingStatus.COMPLETED) {
      throw ApiError.conflict(`This booking is already ${booking.status}`, 'NOT_CANCELLABLE');
    }
    if (booking.startAt <= new Date()) {
      throw ApiError.conflict('This session has already started', 'SESSION_STARTED');
    }
    if (
      booking.status === BookingStatus.PENDING_PAYMENT &&
      booking.studentId.toString() !== actor.id
    ) {
      throw ApiError.conflict('This booking is still waiting for payment', 'NOT_CANCELLABLE');
    }
    return booking;
  }

  private async cancelUnpaid(
    booking: BookingDoc,
    by: CancellationBy,
    reason: string
  ): Promise<boolean> {
    const claimed = await this.bookings.transition(booking.id, BookingStatus.PENDING_PAYMENT, {
      status: BookingStatus.CANCELLED,
      cancelledBy: by,
      cancelReason: reason,
      cancelledAt: new Date(),
      $unset: { holdExpiresAt: 1 },
    });
    if (!claimed) return false;

    if (booking.paymentIntentId) {
      // so a late payment on this attempt is impossible
      await this.payments.cancelPayment(booking.paymentIntentId).catch((err) => {
        logger.warn(`Could not cancel payment ${booking.paymentIntentId}: ${String(err)}`);
      });
    }
    return true;
  }

  private async seatStillFree(booking: BookingDoc): Promise<boolean> {
    const session = await this.sessions.findById(booking.sessionId.toString());
    if (!session) return false;
    const taken = await this.bookings.seatsTakenBySlot(
      session.id,
      booking.startAt,
      new Date(booking.startAt.getTime() + 1)
    );
    return (taken.get(booking.startAt.getTime()) ?? 0) < session.maxParticipants;
  }

  private async refundLatePayment(booking: BookingDoc, reason: string): Promise<void> {
    await this.bookings.updateById(booking.id, {
      status: BookingStatus.CANCELLED,
      cancelledBy: CancellationBy.SYSTEM,
      cancelReason: reason,
      cancelledAt: new Date(),
      paymentStatus: PaymentStatus.SUCCEEDED,
      paidAt: new Date(),
    });
    try {
      await this.payments.refund(
        booking.paymentIntentId as string,
        booking.amountCents,
        `late_${booking.id}`
      );
      await this.bookings.updateById(booking.id, {
        refundedCents: booking.amountCents,
        paymentStatus: PaymentStatus.REFUNDED,
      });
    } catch (err) {
      // Needs a human: the student paid and nothing was refunded.
      logger.error(`LATE PAYMENT REFUND FAILED for booking ${booking.id}`, err);
    }
  }

  private async dropIfLostRace(booking: BookingDoc, session: SessionDoc): Promise<void> {
    const lost = async (message: string, code: string): Promise<never> => {
      await this.bookings.deleteById(booking.id);
      throw ApiError.conflict(message, code);
    };

    const earlierOnSlot = await this.bookings.countActiveOnSlotBefore(
      session.id,
      booking.startAt,
      booking.id
    );
    if (earlierOnSlot >= session.maxParticipants) {
      return lost('Someone just took the last seat. Please pick another time', 'SLOT_FULL');
    }

    const isEarlier = (b: BookingDoc) => b.id < booking.id;
    const sameSlot = (b: BookingDoc) =>
      b.sessionId.equals(booking.sessionId) && b.startAt.getTime() === booking.startAt.getTime();

    const mine = await this.bookings.findActiveForUserBetween(
      'student',
      booking.studentId.toString(),
      booking.startAt,
      booking.endAt
    );
    if (mine.some((b) => b.id !== booking.id && isEarlier(b))) {
      return lost('You already have a booking at this time', 'STUDENT_BUSY');
    }

    const theirs = await this.bookings.findActiveForUserBetween(
      'instructor',
      booking.instructorId.toString(),
      booking.startAt,
      booking.endAt
    );
    if (theirs.some((b) => b.id !== booking.id && isEarlier(b) && !sameSlot(b))) {
      return lost('The instructor was just booked for this time', 'INSTRUCTOR_BUSY');
    }
  }

  private assertCanSee(actor: AuthUser, row: BookingRow) {
    const allowed =
      actor.role === Role.ADMIN || row.student._id === actor.id || row.instructor._id === actor.id;
    if (!allowed) throw ApiError.notFound('Booking not found');
  }

  private async rowOrThrow(id: string): Promise<BookingRow> {
    const row = await this.bookings.findDetailed(id);
    if (!row) throw ApiError.notFound('Booking not found');
    return row;
  }

  private async viewOrThrow(id: string): Promise<BookingView> {
    return (await this.enrich([await this.rowOrThrow(id)]))[0];
  }

  /** Adds canCancel and, for group sessions, how many students are on the slot (a number only). */
  private async enrich(rows: BookingRow[]): Promise<BookingView[]> {
    const groupSlots = rows
      .filter((r) => r.session.maxParticipants > 1)
      .map((r) => ({ sessionId: r.session._id, startAt: r.startAt }));
    const counts = await this.bookings.participantCounts(groupSlots);
    const now = new Date();

    return rows.map((r) => ({
      ...r,
      canCancel: r.status === BookingStatus.CONFIRMED && r.startAt > now,
      participantCount:
        r.session.maxParticipants > 1
          ? (counts.get(slotKey(r.session._id, r.startAt)) ?? 0)
          : undefined,
    }));
  }
}
