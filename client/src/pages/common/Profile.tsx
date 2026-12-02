import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import { patch, post, errorInfo } from '@/lib/http';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { userUpdated } from '@/store/authSlice';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { ImagePicker } from '@/components/ui/ImagePicker';
import type { User } from '@/types/api';

const zones = (): string[] => {
  try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); } catch { return ['UTC']; }
};

export default function Profile() {
  const user = useAppSelector((s) => s.auth.user)!;
  const dispatch = useAppDispatch();
  const [name, setName] = useState(user.name);
  const [bio, setBio] = useState(user.bio ?? '');
  const [timezone, setTimezone] = useState(user.timezone);
  const [avatar, setAvatar] = useState(user.avatarUrl);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await patch<{ user: User }>('/users/me', { name, bio, timezone, avatarUrl: avatar ?? null });
      dispatch(userUpdated(res.data.user));
      toast.success('Profile saved');
    } catch (err) { const i = errorInfo(err); setErrors(i.fields); if (!Object.keys(i.fields).length) toast.error(i.message); }
    finally { setBusy(false); }
  };

  const tzs = zones();
  return (
    <div className="mx-auto max-w-2xl space-y-12 px-4 py-10 sm:px-6">
      <div>
        <h1 className="font-serif text-4xl text-ink sm:text-5xl">Your profile</h1>
        <p className="mt-2 text-muted">{user.email}</p>
        <form onSubmit={save} noValidate className="mt-8 space-y-6">
          <ImagePicker label="Profile picture" shape="round" folder="avatars" maxSide={512} value={avatar} onChange={setAvatar} hint="JPG, PNG or WebP. It is shown in chat and on your bookings." />
          <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} error={errors.name} />
          <div>
            <label htmlFor="bio" className="mb-1.5 block text-sm font-medium text-ink">About you (optional)</label>
            <textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={300}
              className="w-full rounded-xl border border-line bg-surface p-3 text-ink focus:border-accent focus:outline-none" />
            {errors.bio ? <p role="alert" className="mt-1.5 text-sm text-coral">{errors.bio}</p> : null}
          </div>
          <div>
            <label htmlFor="tz" className="mb-1.5 block text-sm font-medium text-ink">Time zone</label>
            <select id="tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus:border-accent focus:outline-none">
              {(tzs.includes(timezone) ? tzs : [timezone, ...tzs]).map((z) => <option key={z}>{z}</option>)}
            </select>
          </div>
          <Button type="submit" size="lg" loading={busy}>Save profile</Button>
        </form>
      </div>
      <PasswordForm hasPassword={user.providers.includes('local')} />
    </div>
  );
}

function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  if (!hasPassword) {
    return (
      <section className="rounded-3xl border border-line bg-surface p-6">
        <h2 className="font-semibold text-ink">Password</h2>
        <p className="mt-2 text-sm text-muted">You sign in with Google. To also sign in with a password, use "Forgot password" on the login page.</p>
      </section>
    );
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try { await post('/users/me/change-password', { currentPassword: current, newPassword: next }); toast.success('Password changed'); setCurrent(''); setNext(''); }
    catch (err) { const i = errorInfo(err); setErrors(Object.keys(i.fields).length ? i.fields : { currentPassword: i.message }); }
    finally { setBusy(false); }
  };
  return (
    <section>
      <h2 className="font-serif text-2xl text-ink">Change password</h2>
      <form onSubmit={submit} noValidate className="mt-5 space-y-5">
        <Field label="Current password" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} error={errors.currentPassword} />
        <Field label="New password" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} error={errors.newPassword} hint="At least 8 characters, with a letter and a number" />
        <Button type="submit" variant="outline" loading={busy} disabled={!current || !next}>Change password</Button>
      </form>
    </section>
  );
}
