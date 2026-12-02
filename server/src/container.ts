import { EmailService } from './integrations/email.service';
import { GoogleOAuthService } from './integrations/google.service';
import { ImageKitService } from './integrations/imagekit.service';
import { UserService } from './services/UserService';
import { InstructorApplicationRepository } from './repositories/InstructorApplicationRepository';
import { InstructorProfileRepository } from './repositories/InstructorProfileRepository';
import { InstructorService } from './services/InstructorService';
import { BookingRepository } from './repositories/BookingRepository';
import { SessionRepository } from './repositories/SessionRepository';
import { SessionService } from './services/SessionService';
import { SlotService } from './services/SlotService';
import { StripePaymentService } from './integrations/payment.service';
import { BookingService } from './services/BookingService';
import { LockRepository } from './repositories/LockRepository';
import { AnnouncementRepository } from './repositories/AnnouncementRepository';
import { NotificationRepository } from './repositories/NotificationRepository';
import { SearchHistoryRepository } from './repositories/SearchHistoryRepository';
import { AnnouncementService } from './services/AnnouncementService';
import { ReminderService } from './services/ReminderService';
import { NotificationService } from './services/NotificationService';
import { SocketGateway } from './integrations/realtime.gateway';
import { ChatReportRepository } from './repositories/ChatReportRepository';
import { ConversationRepository } from './repositories/ConversationRepository';
import { MessageRepository } from './repositories/MessageRepository';
import { ChatReportService } from './services/ChatReportService';
import { ConversationBroadcaster } from './services/ConversationBroadcaster';
import { ConversationService } from './services/ConversationService';
import { MessageService } from './services/MessageService';
import { CallService } from './services/CallService';
import { DashboardRepository } from './repositories/DashboardRepository';
import { AdminUserService } from './services/AdminUserService';
import { DashboardService } from './services/DashboardService';
import { ModerationService } from './services/ModerationService';
import { GeminiClient } from './integrations/gemini.client';
import { AiChatRepository } from './repositories/AiChatRepository';
import { AiRatingRepository } from './repositories/AiRatingRepository';
import { AiService } from './services/AiService';
import { OtpRepository } from './repositories/OtpRepository';
import { RefreshTokenRepository } from './repositories/RefreshTokenRepository';
import { UserRepository } from './repositories/UserRepository';
import { AuthService } from './services/AuthService';

/**
 * Composition root: the one place where concrete classes are wired together.
 * Everything else depends on interfaces.
 */
const userRepository = new UserRepository();
const otpRepository = new OtpRepository();
const refreshTokenRepository = new RefreshTokenRepository();

const instructorApplicationRepository = new InstructorApplicationRepository();
const instructorProfileRepository = new InstructorProfileRepository();

const sessionRepository = new SessionRepository();
const bookingRepository = new BookingRepository();
const lockRepository = new LockRepository();
const conversationRepository = new ConversationRepository();
const messageRepository = new MessageRepository();
const chatReportRepository = new ChatReportRepository();
const notificationRepository = new NotificationRepository();
const announcementRepository = new AnnouncementRepository();
const searchHistoryRepository = new SearchHistoryRepository();

const emailService = new EmailService();
const gateway = new SocketGateway();
const googleService = new GoogleOAuthService();
const imageKitService = new ImageKitService();
const paymentService = new StripePaymentService();

const notificationService = new NotificationService(
  notificationRepository,
  userRepository,
  emailService,
  gateway
);

const announcementService = new AnnouncementService(
  announcementRepository,
  notificationRepository,
  userRepository,
  gateway
);

const authService = new AuthService(
  userRepository,
  otpRepository,
  refreshTokenRepository,
  emailService
);

const userService = new UserService(
  userRepository,
  refreshTokenRepository,
  imageKitService,
  bookingRepository
);

const instructorService = new InstructorService(
  userRepository,
  instructorApplicationRepository,
  instructorProfileRepository,
  notificationService
);

const slotService = new SlotService(bookingRepository);
const sessionService = new SessionService(
  sessionRepository,
  bookingRepository,
  slotService,
  searchHistoryRepository
);

const bookingService = new BookingService(
  bookingRepository,
  sessionRepository,
  userRepository,
  slotService,
  paymentService,
  lockRepository,
  notificationService
);

const reminderService = new ReminderService(
  bookingRepository,
  sessionRepository,
  notificationService
);

const conversationBroadcaster = new ConversationBroadcaster(
  conversationRepository,
  userRepository,
  gateway
);
const conversationService = new ConversationService(
  conversationRepository,
  messageRepository,
  userRepository,
  bookingRepository,
  gateway,
  conversationBroadcaster
);
const messageService = new MessageService(
  conversationRepository,
  messageRepository,
  userRepository,
  gateway,
  conversationBroadcaster
);
const chatReportService = new ChatReportService(
  chatReportRepository,
  conversationRepository,
  messageRepository
);

const callService = new CallService(bookingRepository, sessionRepository);

const aiService = new AiService(
  new AiChatRepository(),
  new AiRatingRepository(),
  new GeminiClient()
);

const dashboardService = new DashboardService(userRepository, new DashboardRepository());
const adminUserService = new AdminUserService(
  userRepository,
  bookingRepository,
  sessionRepository,
  chatReportRepository,
  bookingService,
  refreshTokenRepository,
  gateway
);
const moderationService = new ModerationService(
  chatReportRepository,
  messageRepository,
  messageService,
  userRepository,
  notificationService
);

export const container = {
  userRepository,
  authService,
  userService,
  instructorService,
  sessionService,
  slotService,
  paymentService,
  bookingService,
  callService,
  dashboardService,
  aiService,
  adminUserService,
  moderationService,
  gateway,
  conversationService,
  messageService,
  chatReportService,
  conversationRepository,
  reminderService,
  notificationService,
  announcementService,
  notificationRepository,
  announcementRepository,
  searchHistoryRepository,
  bookingRepository,
  sessionRepository,
  googleService,
};
