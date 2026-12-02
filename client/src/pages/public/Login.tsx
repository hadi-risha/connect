import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { GoogleButton, Divider } from '@/components/auth/GoogleButton';
import { post, errorInfo } from '@/lib/http';
import { useAppDispatch } from '@/hooks/redux';
import { signedIn } from '@/store/authSlice';
import type { AuthPayload } from '@/types/api';

const googleErrors: Record<string, string> = {
  google_failed: 'Google sign-in did not finish. Please try again.',
  account_blocked: 'This account has been blocked. Contact support if you think this is a mistake.',
  google_email_unverified: 'Your Google email is not verified.',
};

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();

  useEffect(() => {
    const code = params.get('error');
    if (code) setError(googleErrors[code] ?? 'Sign-in failed. Please try again.');
  }, [params]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      const res = await post<AuthPayload>('/auth/login', { email, password });
      dispatch(signedIn(res.data));
      toast.success(`Welcome back, ${res.data.user.name.split(' ')[0]}`);
      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? `/${res.data.user.role}/home`, { replace: true });
    } catch (err) {
      const info = errorInfo(err);
      if (info.code === 'EMAIL_NOT_VERIFIED') {
        toast('We sent you a new code. Check your email.');
        navigate('/verify', { state: { email } });
        return;
      }
      setFields(info.fields);
      setError(info.fields.email || info.fields.password ? '' : info.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="font-serif text-4xl text-ink">Welcome back</h1>
      <p className="mt-2 text-muted">Log in to pick up where you left off.</p>

      {error ? (
        <div role="alert" className="mt-6 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-ink">
          {error}
        </div>
      ) : null}

      <div className="mt-8"><GoogleButton label="Continue with Google" /></div>
      <Divider />

      <form onSubmit={submit} className="space-y-5" noValidate>
        <Field label="Email" type="email" autoComplete="email" value={email} error={fields.email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        <Field label="Password" type="password" autoComplete="current-password" value={password} error={fields.password}
          onChange={(e) => setPassword(e.target.value)} required />
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-medium text-accent hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" size="lg" loading={busy} className="w-full">Log in</Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        New to Connect? <Link to="/signup" className="font-semibold text-accent hover:underline">Create an account</Link>
      </p>
    </>
  );
}
