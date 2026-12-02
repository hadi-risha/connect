import type { PaymentEvent } from '../../integrations/payment.service';
import type { BlockPreview, BulkCancelResult } from '../../interfaces/admin.interface';
import type { AuthUser } from '../../interfaces/auth.interface';
import type {
  BookingView,
  EarningsSummary,
  StudentOverview,
} from '../../interfaces/booking.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { RefundDecision } from '../../utils/refundPolicy';
import type { CreateBookingDto, ListBookingsQueryDto } from '../../validators/booking.validator';

export interface CreatedBooking {
  booking: BookingView;
  /** Used by Stripe Elements on the client to take the payment */
  clientSecret: string;
}

export interface CancelResult {
  booking: BookingView;
  refund: RefundDecision;
}

export interface IBookingService {
  // student
  create(studentId: string, dto: CreateBookingDto): Promise<CreatedBooking>;
  listForStudent(
    studentId: string,
    query: ListBookingsQueryDto
  ): Promise<PaginatedResult<BookingView>>;

  // instructor
  listForInstructor(
    instructorId: string,
    query: ListBookingsQueryDto
  ): Promise<PaginatedResult<BookingView>>;
  earnings(instructorId: string): Promise<EarningsSummary>;
  listStudents(
    instructorId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<StudentOverview>>;

  // both sides
  getById(actor: AuthUser, bookingId: string): Promise<BookingView>;
  previewCancel(actor: AuthUser, bookingId: string): Promise<RefundDecision>;
  cancel(actor: AuthUser, bookingId: string, reason?: string): Promise<CancelResult>;

  // payments and background work
  handlePaymentEvent(event: PaymentEvent): Promise<void>;
  expireStaleHolds(): Promise<number>;
  completeFinished(): Promise<number>;

  // admin: blocking a user
  /** What blocking this person would cancel and refund. Changes nothing. */
  previewCancelAllForUser(userId: string): Promise<BlockPreview>;
  /** Cancels everything upcoming for this person (either side), refunding in full. */
  cancelAllUpcomingForUser(
    adminId: string,
    userId: string,
    reason: string
  ): Promise<BulkCancelResult>;
}
