import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check } from 'lucide-react';
import toast from 'react-hot-toast';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { GoogleButton, Divider } from '@/components/auth/GoogleButton';
import { post, errorInfo } from '@/lib/http';

export default function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  const rules = useMemo(
    () => [
      { ok: password.length >= 8, text: 'At least 8 characters' },
      { ok: /[A-Za-z]/.test(password), text: 'A letter' },
      { ok: /\d/.test(password), text: 'A number' },
    ],
    [password]
  );

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setFields({});
    try {
      await post('/auth/signup', {
        name, email, password,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      toast.success('Check your email for a 6 digit code');
      navigate('/verify', { state: { email } });
    } catch (err) {
      const info = errorInfo(err);
      setFields(info.fields);
      setError(Object.keys(info.fields).length ? '' : info.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <h1 className="font-serif text-4xl text-ink">Create your account</h1>
      <p className="mt-2 text-muted">Free to join. Pay only when you book a session.</p>

      {error ? (
        <div role="alert" className="mt-6 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-ink">
          {error}{' '}
          {error.includes('already exists') ? <Link to="/login" className="font-semibold text-accent underline">Log in</Link> : null}
        </div>
      ) : null}

      <div className="mt-8"><GoogleButton label="Sign up with Google" /></div>
      <Divider />

      <form onSubmit={submit} className="space-y-5" noValidate>
        <Field label="Full name" autoComplete="name" value={name} error={fields.name}
          onChange={(e) => setName(e.target.value)} placeholder="Your name" required />
        <Field label="Email" type="email" autoComplete="email" value={email} error={fields.email}
          onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
        <div>
          <Field label="Password" type="password" autoComplete="new-password" value={password} error={fields.password}
            onChange={(e) => setPassword(e.target.value)} required />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
            {rules.map((r) => (
              <li key={r.text} className={`flex items-center gap-1.5 ${r.ok ? 'text-[#0f9f6e]' : 'text-muted'}`}>
                <Check className={`size-3.5 ${r.ok ? '' : 'opacity-30'}`} aria-hidden /> {r.text}
              </li>
            ))}
          </ul>
        </div>
        <Button type="submit" size="lg" loading={busy} className="w-full">Create account</Button>
      </form>

      <p className="mt-8 text-center text-sm text-muted">
        Already have an account? <Link to="/login" className="font-semibold text-accent hover:underline">Log in</Link>
      </p>
    </>
  );
}
