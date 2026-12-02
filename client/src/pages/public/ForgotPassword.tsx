import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { post, errorInfo } from '@/lib/http';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await post('/auth/forgot-password', { email });
      toast.success('If that email has an account, a code is on its way');
      navigate('/reset-password', { state: { email } });
    } catch (err) {
      const info = errorInfo(err);
      setError(info.fields.email ?? info.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="font-serif text-4xl text-ink">Forgot your password?</h1>
      <p className="mt-2 text-muted">Enter your email and we will send you a code to set a new one. This also works if you signed up with Google and want a password.</p>
      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <Field label="Email" type="email" autoComplete="email" value={email} error={error}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        <Button type="submit" size="lg" loading={busy} className="w-full">Send the code</Button>
      </form>
      <p className="mt-8 text-center text-sm text-muted">
        Remembered it? <Link to="/login" className="font-semibold text-accent hover:underline">Back to log in</Link>
      </p>
    </>
  );
}
