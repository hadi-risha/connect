import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Button } from '@/components/ui/Button';
import { CodeInput } from '@/components/auth/CodeInput';
import { post, errorInfo } from '@/lib/http';
import { useAppDispatch } from '@/hooks/redux';
import { signedIn } from '@/store/authSlice';
import type { AuthPayload } from '@/types/api';

const COOLDOWN = 60;

export default function Verify() {
  const email = (useLocation().state as { email?: string } | null)?.email;
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(COOLDOWN);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  if (!email) return <Navigate to="/signup" replace />;

  const submit = async (e?: FormEvent) => {
    e?.preventDefault();
    if (code.length !== 6) return setError('Enter all 6 digits');
    setBusy(true);
    setError('');
    try {
      const res = await post<AuthPayload>('/auth/verify-otp', { email, code });
      dispatch(signedIn(res.data));
      toast.success('Email verified. Welcome to Connect!');
      navigate(`/${res.data.user.role}/home`, { replace: true, state: { first: true } });
    } catch (err) {
      setError(errorInfo(err).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    try {
      await post('/auth/resend-otp', { email });
      toast.success('A new code is on its way');
      setWait(COOLDOWN);
    } catch (err) {
      toast.error(errorInfo(err).message);
    }
  };

  return (
    <>
      <h1 className="font-serif text-4xl text-ink">Check your email</h1>
      <p className="mt-2 text-muted">
        We sent a 6 digit code to <span className="font-semibold text-ink">{email}</span>. It expires in 10 minutes.
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <CodeInput value={code} onChange={(v) => { setCode(v); setError(''); }} disabled={busy} />
        {error ? <p role="alert" className="text-sm text-coral">{error}</p> : null}
        <Button type="submit" size="lg" loading={busy} className="w-full">Verify and continue</Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        Did not get it? Look in spam, or{' '}
        {wait > 0 ? (
          <span>resend in {wait}s</span>
        ) : (
          <button onClick={resend} className="font-semibold text-accent hover:underline">send a new code</button>
        )}
      </p>
    </>
  );
}
