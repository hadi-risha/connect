import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FullPageSpinner } from '@/components/ui/Spinner';
import { useAppDispatch } from '@/hooks/redux';
import { bootSession } from '@/store/authSlice';

/** Google sends people back here. The refresh cookie is already set, so one refresh call signs them in. */
export default function AuthCallback() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    dispatch(bootSession()).then((res) => {
      const user = res.payload as { role: string } | null;
      navigate(user ? `/${user.role}/home` : '/login?error=google_failed', { replace: true });
    });
  }, [dispatch, navigate]);

  return <FullPageSpinner />;
}
