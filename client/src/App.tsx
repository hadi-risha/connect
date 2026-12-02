import { useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { useAppDispatch } from '@/hooks/redux';
import { bootSession } from '@/store/authSlice';
import { Role } from '@/types/api';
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
import HowItWorks from '@/pages/public/HowItWorks';
import Sessions from '@/pages/public/Sessions';
import SessionDetail from '@/pages/public/SessionDetail';
import InstructorProfile from '@/pages/public/InstructorProfile';
import StudentHome from '@/pages/student/StudentHome';
import Book from '@/pages/student/Book';
import Pay from '@/pages/student/Pay';
import Bookings from '@/pages/common/Bookings';
import CallRoom from '@/pages/common/CallRoom';
import Chat from '@/pages/common/Chat';
import JoinGroup from '@/pages/common/JoinGroup';
import Notifications from '@/pages/common/Notifications';
import Apply from '@/pages/student/Apply';
import InstructorHome from '@/pages/instructor/InstructorHome';
import MySessions from '@/pages/instructor/MySessions';
import SessionForm from '@/pages/instructor/SessionForm';
import Students from '@/pages/instructor/Students';
import Earnings from '@/pages/instructor/Earnings';
import InstructorProfileEdit from '@/pages/instructor/Profile';
import { AdminShell } from '@/components/layout/AdminShell';
import AdminDashboard from '@/pages/admin/Dashboard';
import AdminApplications from '@/pages/admin/Applications';
import AdminUsers from '@/pages/admin/Users';
import AdminReports from '@/pages/admin/Reports';
import AdminAnnouncements from '@/pages/admin/Announcements';
import AdminAiRatings from '@/pages/admin/AiRatings';
import Assistant from '@/pages/common/Assistant';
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
          <Route path="/sessions" element={<Sessions />} />
          <Route path="/sessions/:id" element={<SessionDetail />} />
          <Route element={<RequireAuth />}>
            <Route path="/instructors/:id" element={<InstructorProfile />} />
            <Route path="/notifications" element={<Notifications />} />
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
    </>
  );
}
