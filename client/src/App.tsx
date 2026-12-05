import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAppDispatch } from '@/hooks/redux';
import { bootSession } from '@/store/authSlice';
import { Role } from '@/types/api';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { GuestOnly, RequireAuth } from '@/routes/guards';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';
import Landing from '@/pages/public/Landing';
import Login from '@/pages/public/Login';
import Signup from '@/pages/public/Signup';
import Verify from '@/pages/public/Verify';
import ForgotPassword from '@/pages/public/ForgotPassword';
import ResetPassword from '@/pages/public/ResetPassword';
import AuthCallback from '@/pages/public/AuthCallback';
const HowItWorks = lazy(() => import('@/pages/public/HowItWorks'));
const Privacy = lazy(() => import('@/pages/public/Privacy'));
const Terms = lazy(() => import('@/pages/public/Terms'));
const Sessions = lazy(() => import('@/pages/public/Sessions'));
const SessionDetail = lazy(() => import('@/pages/public/SessionDetail'));
const InstructorProfile = lazy(() => import('@/pages/public/InstructorProfile'));
const StudentHome = lazy(() => import('@/pages/student/StudentHome'));
const Book = lazy(() => import('@/pages/student/Book'));
const Pay = lazy(() => import('@/pages/student/Pay'));
const Bookings = lazy(() => import('@/pages/common/Bookings'));
const CallRoom = lazy(() => import('@/pages/common/CallRoom'));
const Chat = lazy(() => import('@/pages/common/Chat'));
const JoinGroup = lazy(() => import('@/pages/common/JoinGroup'));
const Notifications = lazy(() => import('@/pages/common/Notifications'));
const Profile = lazy(() => import('@/pages/common/Profile'));
const Apply = lazy(() => import('@/pages/student/Apply'));
const InstructorHome = lazy(() => import('@/pages/instructor/InstructorHome'));
const MySessions = lazy(() => import('@/pages/instructor/MySessions'));
const SessionForm = lazy(() => import('@/pages/instructor/SessionForm'));
const Students = lazy(() => import('@/pages/instructor/Students'));
const Earnings = lazy(() => import('@/pages/instructor/Earnings'));
const InstructorProfileEdit = lazy(() => import('@/pages/instructor/Profile'));
import { AdminShell } from '@/components/layout/AdminShell';
const AdminDashboard = lazy(() => import('@/pages/admin/Dashboard'));
const AdminApplications = lazy(() => import('@/pages/admin/Applications'));
const AdminUsers = lazy(() => import('@/pages/admin/Users'));
const AdminReports = lazy(() => import('@/pages/admin/Reports'));
const AdminAnnouncements = lazy(() => import('@/pages/admin/Announcements'));
const AdminAiRatings = lazy(() => import('@/pages/admin/AiRatings'));
const Assistant = lazy(() => import('@/pages/common/Assistant'));
import { LiveUpdates } from '@/components/layout/LiveUpdates';
import { NotFound, Unauthorized } from '@/pages/common/StatusPage';

export default function App() {
  const dispatch = useAppDispatch();
  useEffect(() => {
    dispatch(bootSession());
  }, [dispatch]);

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{ duration: 3500, style: { background: '#051e30', color: '#fff', borderRadius: '14px' } }}
      />
      <LiveUpdates />
      <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/verify" element={<Verify />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
          </Route>
        </Route>
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route element={<RequireAuth roles={[Role.STUDENT, Role.INSTRUCTOR]} />}>
          <Route path="/call/:roomKey" element={<CallRoom />} />
        </Route>

        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/unauthorized" element={<Unauthorized />} />
          <Route path="/how-it-works" element={<HowItWorks />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/sessions/:id" element={<SessionDetail />} />
          <Route element={<RequireAuth />}>
            <Route path="/instructors/:id" element={<InstructorProfile />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route element={<RequireAuth roles={[Role.STUDENT, Role.INSTRUCTOR]} />}>
            <Route path="/chat" element={<Chat />} />
            <Route path="/chat/join/:token" element={<JoinGroup />} />
            <Route path="/chat/:id" element={<Chat />} />
            <Route path="/assistant" element={<Assistant />} />
            <Route path="/assistant/:id" element={<Assistant />} />
          </Route>

          <Route element={<RequireAuth roles={[Role.STUDENT]} />}>
            <Route path="/student/home" element={<StudentHome />} />
            <Route path="/student/bookings" element={<Bookings />} />
            <Route path="/student/apply" element={<Apply />} />
            <Route path="/book/:sessionId" element={<Book />} />
            <Route path="/pay/:bookingId" element={<Pay />} />
          </Route>
          <Route element={<RequireAuth roles={[Role.INSTRUCTOR]} />}>
            <Route path="/instructor/home" element={<InstructorHome />} />
            <Route path="/instructor/sessions" element={<MySessions />} />
            <Route path="/instructor/sessions/new" element={<SessionForm />} />
            <Route path="/instructor/sessions/:id/edit" element={<SessionForm />} />
            <Route path="/instructor/bookings" element={<Bookings asInstructor />} />
            <Route path="/instructor/students" element={<Students />} />
            <Route path="/instructor/earnings" element={<Earnings />} />
            <Route path="/instructor/profile" element={<InstructorProfileEdit />} />
          </Route>
          <Route element={<RequireAuth roles={[Role.ADMIN]} />}>
            <Route element={<AdminShell />}>
              <Route path="/admin/home" element={<AdminDashboard />} />
              <Route path="/admin/applications" element={<AdminApplications />} />
              <Route path="/admin/users" element={<AdminUsers />} />
              <Route path="/admin/reports" element={<AdminReports />} />
              <Route path="/admin/announcements" element={<AdminAnnouncements />} />
              <Route path="/admin/ai-ratings" element={<AdminAiRatings />} />
            </Route>
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      </Suspense>
    </>
  );
}
