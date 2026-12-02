import { useState, type FormEvent } from 'react';
import { Megaphone, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { del, get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Spinner } from '@/components/ui/Spinner';
import type { AnnouncementItem } from '@/types/admin';
import type { Paginated } from '@/types/session';

export default function Announcements() {
  const list = useApi(() => get<Paginated<AnnouncementItem>>('/admin/announcements', { limit: 20 }), 'ann');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState('all');
  const [level, setLevel] = useState('info');
  const [expires, setExpires] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const send = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({});
    try {
      const res = await post('/admin/announcements', { title, message, audience, level, expiresAt: expires ? new Date(`${expires}T23:59`).toISOString() : undefined });
      toast.success(res.message ?? 'Sent');
      setTitle(''); setMessage(''); setExpires(''); list.reload();
    } catch (err) { const i = errorInfo(err); setErrors(i.fields); if (!Object.keys(i.fields).length) toast.error(i.message); }
    finally { setBusy(false); }
  };
  const remove = async (id: string) => { try { await del(`/admin/announcements/${id}`); toast.success('Deleted'); list.reload(); } catch (e) { toast.error(errorInfo(e).message); } };

  return (
    <div>
      <h1 className="font-serif text-4xl text-ink">Announcements</h1>
      <p className="mt-2 text-muted">Tell everyone, or just students or instructors. It shows as a banner and as a notification.</p>

      <form onSubmit={send} noValidate className="mt-6 space-y-4 rounded-3xl border border-line bg-surface p-6 shadow-card">
        <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} error={errors.title} />
        <div>
          <label htmlFor="msg" className="mb-1.5 block text-sm font-medium text-ink">Message</label>
          <textarea id="msg" value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={600}
            className={`w-full rounded-xl border bg-surface p-3 text-ink focus:border-accent focus:outline-none ${errors.message ? 'border-coral' : 'border-line'}`} />
          {errors.message ? <p role="alert" className="mt-1.5 text-sm text-coral">{errors.message}</p> : null}
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <Sel label="Send to" value={audience} onChange={setAudience} options={[['all', 'Everyone'], ['students', 'Students'], ['instructors', 'Instructors']]} />
          <Sel label="Style" value={level} onChange={setLevel} options={[['info', 'Information'], ['warning', 'Warning']]} />
          <Field label="Banner until (optional)" type="date" value={expires} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setExpires(e.target.value)} error={errors.expiresAt} />
        </div>
        <Button type="submit" loading={busy} disabled={title.trim().length < 3 || message.trim().length < 5}>Send announcement</Button>
      </form>

      <h2 className="mt-10 font-semibold text-ink">Sent</h2>
      <ul className="mt-4 space-y-3">
        {list.loading && !list.data ? <Spinner label="Loading" /> : null}
        {list.data?.items.map((a) => (
          <li key={a._id} className="flex items-start gap-4 rounded-2xl border border-line bg-surface p-4">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-ink">{a.title} <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${a.level === 'warning' ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300' : 'bg-mint/20 text-[#0b7a55] dark:text-mint'}`}>{a.level}</span></p>
              <p className="mt-1 text-sm text-muted">{a.message}</p>
              <p className="mt-1.5 text-xs text-muted">To {a.audience} · {a.recipientCount} people · {new Date(a.createdAt).toLocaleDateString()}{a.expiresAt ? ` · banner until ${new Date(a.expiresAt).toLocaleDateString()}` : ''}</p>
            </div>
            <button onClick={() => remove(a._id)} aria-label={`Delete ${a.title}`} className="grid size-8 place-items-center rounded-full text-muted hover:text-coral"><Trash2 className="size-4" /></button>
          </li>
        ))}
      </ul>
      {list.data && list.data.items.length === 0 ? <div className="mt-4"><EmptyState icon={Megaphone} title="No announcements yet" text="Use the form above to send your first one." /></div> : null}
    </div>
  );
}

function Sel({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: string[][] }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-ink">{label}
        <select value={value} onChange={(e) => onChange(e.target.value)} className="mt-1.5 h-12 w-full rounded-xl border border-line bg-surface px-4 font-normal text-ink focus:border-accent focus:outline-none">
          {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </label>
    </div>
  );
}
