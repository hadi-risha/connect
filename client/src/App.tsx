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
import Welcome from '@/pages/common/Welcome';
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
          </Route>

          <Route element={<RequireAuth roles={[Role.STUDENT]} />}>
            <Route path="/student/home" element={<StudentHome />} />
            <Route path="/student/bookings" element={<Bookings />} />
            <Route path="/book/:sessionId" element={<Book />} />
            <Route path="/pay/:bookingId" element={<Pay />} />
          </Route>
          <Route element={<RequireAuth roles={[Role.INSTRUCTOR]} />}>
            <Route path="/instructor/home" element={<Welcome />} />
          </Route>
          <Route element={<RequireAuth roles={[Role.ADMIN]} />}>
            <Route path="/admin/home" element={<Welcome />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </>
  );
}
