import { Types, type HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { BUSINESS } from '../config/business';
import {
  AttendanceStatus,
  BookingStatus,
  CancellationBy,
  NotificationType,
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
import type { BlockPreview, BulkCancelResult } from '../interfaces/admin.interface';
import type { CallWindow } from '../interfaces/call.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { makeRoomKey } from '../utils/callRoom';
import { slotKey, type IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { ILockRepository } from '../repositories/interfaces/ILockRepository';
import type { INotificationService } from './interfaces/INotificationService';
import * as text from '../utils/notificationText';
import type { ISessionRepository } from '../repositories/interfaces/ISessionRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { calculateRefund, type RefundDecision } from '../utils/refundPolicy';
import type { CreateBookingDto, ListBookingsQueryDto } from '../validators/booking.validator';
import type { CancelResult, CreatedBooking, IBookingService } from './interfaces/IBookingService';
import type { ISlotService } from './interfaces/ISlotService';

type BookingDoc = HydratedDocument<IBooking>;

const MINUTE_MS = 60_000;
const LOCK_TTL_MS = 10_000;
const LOCK_WAIT_MS = 5_000;
const LOCK_RETRY_MS = 75;

export class BookingService implements IBookingService {
  constructor(
    private readonly bookings: IBookingRepository,
    private readonly sessions: ISessionRepository,
    private readonly users: IUserRepository,
    private readonly slots: ISlotService,
    private readonly payments: IPaymentService,
    private readonly locks: ILockRepository,
    private readonly notifications: INotificationService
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

    // The check and the insert happen under a lock, so the last seat cannot be sold twice.
    const booking = await this.withLocks(
      [`instructor:${session.instructorId}`, `student:${studentId}`],
      async () => {
        // Is this a real slot, with a free seat and no clash for either side?
        const slot = await this.slots.getBookableSlot(session, dto.startAt, studentId);

        return this.bookings.create({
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
      }
    );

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

    await this.notifyCancelled(bookingId, by, refund, reason);
    return { booking: await this.viewOrThrow(bookingId), refund };
  }

  // ------------------------------------------------- admin: block a user

  async previewCancelAllForUser(userId: string): Promise<BlockPreview> {
    const upcoming = await this.bookings.findUpcomingForUser(userId);
    const paid = upcoming.filter((b) => b.status === BookingStatus.CONFIRMED);
    return {
      bookingsToCancel: paid.length,
      holdsToRelease: upcoming.length - paid.length,
      refundCents: paid.reduce((sum, b) => sum + b.amountCents, 0),
      inProgress: await this.bookings.countInProgressForUser(userId),
      currency: BUSINESS.CURRENCY,
    };
  }

  async cancelAllUpcomingForUser(
    adminId: string,
    userId: string,
    reason: string
  ): Promise<BulkCancelResult> {
    const admin: AuthUser = { id: adminId, role: Role.ADMIN };
    const result: BulkCancelResult = {
      cancelled: 0,
      releasedHolds: 0,
      refundedCents: 0,
      inProgress: await this.bookings.countInProgressForUser(userId),
      failed: [],
    };

    for (const booking of await this.bookings.findUpcomingForUser(userId)) {
      try {
        if (booking.status === BookingStatus.PENDING_PAYMENT) {
          if (await this.cancelUnpaid(booking, CancellationBy.ADMIN, reason)) {
            result.releasedHolds++;
          }
          continue;
        }
        // an admin cancellation always refunds in full and tells both people
        const done = await this.cancel(admin, booking.id, reason);
        result.cancelled++;
        result.refundedCents += done.refund.refundCents;
      } catch (err) {
        logger.error(`Could not cancel booking ${booking.id} while blocking ${userId}`, err);
        result.failed.push(booking.id);
      }
    }
    return result;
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
        const confirmed = await this.bookings.transition(
          booking.id,
          BookingStatus.PENDING_PAYMENT,
          {
            $set: {
              status: BookingStatus.CONFIRMED,
              paymentStatus: PaymentStatus.SUCCEEDED,
              paidAt: new Date(),
            },
            $unset: { holdExpiresAt: 1 },
          }
        );
        if (confirmed) await this.notifyConfirmed(booking.id);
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
      await this.notifyRefundOnly(booking.id);
    } catch (err) {
      // Needs a human: the student paid and nothing was refunded.
      logger.error(`LATE PAYMENT REFUND FAILED for booking ${booking.id}`, err);
    }
  }

  /**
   * Runs `work` while holding a lock per key, so two requests for the same instructor
   * or the same student cannot pass the availability check at the same moment.
   */
  private async withLocks<T>(keys: string[], work: () => Promise<T>): Promise<T> {
    const held: string[] = [];
    try {
      // always in the same order, so two requests can never wait on each other
      for (const key of [...keys].sort()) {
        const deadline = Date.now() + LOCK_WAIT_MS;
        while (!(await this.locks.tryAcquire(key, LOCK_TTL_MS))) {
          if (Date.now() > deadline) {
            throw ApiError.conflict(
              'Many bookings are happening right now. Please try again',
              'BUSY'
            );
          }
          await new Promise((resolve) => setTimeout(resolve, LOCK_RETRY_MS));
        }
        held.push(key);
      }
      return await work();
    } finally {
      await Promise.all(held.map((key) => this.locks.release(key)));
    }
  }

  // ------------------------------------------------------- notifications
  // These never throw: a notification problem must not undo a payment or a cancellation.

  private async notifyConfirmed(bookingId: string): Promise<void> {
    try {
      const b = await this.rowOrThrow(bookingId);
      const meta = { bookingId, sessionId: b.session._id, startAt: b.startAt.toISOString() };
      const forStudent = text.bookingConfirmedForStudent(b.session.title);
      const forInstructor = text.newBookingForInstructor(b.session.title, b.student.name);

      await Promise.all([
        this.notifications.notify({
          userId: b.student._id,
          type: NotificationType.BOOKING_CONFIRMED,
          ...forStudent,
          meta,
          email: true,
          dedupeKey: `confirmed:${bookingId}:student`,
        }),
        this.notifications.notify({
          userId: b.instructor._id,
          type: NotificationType.BOOKING_CONFIRMED,
          ...forInstructor,
          meta,
          dedupeKey: `confirmed:${bookingId}:instructor`,
        }),
      ]);
    } catch (err) {
      logger.error(`Could not notify about booking ${bookingId}`, err);
    }
  }

  private async notifyCancelled(
    bookingId: string,
    by: CancellationBy,
    refund: RefundDecision,
    reason?: string
  ): Promise<void> {
    try {
      const b = await this.rowOrThrow(bookingId);
      const meta = { bookingId, sessionId: b.session._id, startAt: b.startAt.toISOString() };
      const type = NotificationType.BOOKING_CANCELLED;
      const jobs: Promise<void>[] = [];

      // The student always hears about it, with the refund result.
      const forStudent = text.cancelledForStudent(
        b.session.title,
        by,
        refund.refundCents,
        b.currency,
        reason
      );
      jobs.push(
        this.notifications.notify({
          userId: b.student._id,
          type,
          ...forStudent,
          meta,
          email: by !== CancellationBy.STUDENT,
          dedupeKey: `cancelled:${bookingId}:student`,
        })
      );
      if (refund.refundCents > 0) {
        jobs.push(
          this.notifications.notify({
            userId: b.student._id,
            type: NotificationType.REFUND_ISSUED,
            ...text.refundIssued(b.session.title, refund.refundCents, b.currency),
            meta,
            dedupeKey: `refund:${bookingId}`,
          })
        );
      }

      // The instructor hears about it unless they were the one who cancelled.
      if (by !== CancellationBy.INSTRUCTOR) {
        jobs.push(
          this.notifications.notify({
            userId: b.instructor._id,
            type,
            ...text.cancelledForInstructor(
              b.session.title,
              b.student.name,
              by,
              refund.retainedCents,
              b.currency
            ),
            meta,
            dedupeKey: `cancelled:${bookingId}:instructor`,
          })
        );
      }
      await Promise.all(jobs);
    } catch (err) {
      logger.error(`Could not notify about cancelled booking ${bookingId}`, err);
    }
  }

  private async notifyRefundOnly(bookingId: string): Promise<void> {
    try {
      const b = await this.rowOrThrow(bookingId);
      await this.notifications.notify({
        userId: b.student._id,
        type: NotificationType.REFUND_ISSUED,
        ...text.refundIssued(b.session.title, b.amountCents, b.currency),
        meta: { bookingId, sessionId: b.session._id },
        email: true,
        dedupeKey: `refund:${bookingId}`,
      });
    } catch (err) {
      logger.error(`Could not notify about refund for booking ${bookingId}`, err);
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

  /** When the video room is open. Only for upcoming paid bookings, so past sessions get no link. */
  private callWindow(row: BookingRow, now: Date): CallWindow | undefined {
    if (row.status !== BookingStatus.CONFIRMED || row.endAt <= now) return undefined;
    const opensAt = new Date(
      row.startAt.getTime() - BUSINESS.CALL_OPENS_MINUTES_BEFORE * MINUTE_MS
    );
    return {
      roomKey: makeRoomKey(row.session._id, row.startAt),
      opensAt,
      closesAt: row.endAt,
      canJoinNow: now >= opensAt,
    };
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
      call: this.callWindow(r, now),
      participantCount:
        r.session.maxParticipants > 1
          ? (counts.get(slotKey(r.session._id, r.startAt)) ?? 0)
          : undefined,
    }));
  }
}
