import { useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { CodeInput } from '@/components/auth/CodeInput';
import { post, errorInfo } from '@/lib/http';

export default function ResetPassword() {
  const email = (useLocation().state as { email?: string } | null)?.email;
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  if (!email) return <Navigate to="/forgot-password" replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (code.length !== 6) return setError('Enter all 6 digits of the code');
    setBusy(true);
    setError('');
    setFieldError('');
    try {
      await post('/auth/reset-password', { email, code, newPassword: password });
      toast.success('Password updated. Log in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      const info = errorInfo(err);
      if (info.fields.newPassword) setFieldError(info.fields.newPassword);
      else setError(info.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="font-serif text-4xl text-ink">Set a new password</h1>
      <p className="mt-2 text-muted">Enter the code we sent to <span className="font-semibold text-ink">{email}</span>, then choose a new password.</p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <CodeInput value={code} onChange={(v) => { setCode(v); setError(''); }} disabled={busy} />
        {error ? <p role="alert" className="text-sm text-coral">{error}</p> : null}
        <Field label="New password" type="password" autoComplete="new-password" value={password} error={fieldError}
          hint="At least 8 characters, with a letter and a number" onChange={(e) => setPassword(e.target.value)} required />
        <Button type="submit" size="lg" loading={busy} className="w-full">Update password</Button>
      </form>
    </>
  );
}
