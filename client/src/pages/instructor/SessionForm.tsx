import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarOff, Plus, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, http, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Field } from '@/components/ui/Field';
import { ImagePicker } from '@/components/ui/ImagePicker';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { CATEGORIES } from '@/types/session';
import type { MySession } from '@/types/instructor';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const to12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const zones = (): string[] => {
  try { return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('timeZone'); } catch { return ['UTC']; }
};

export default function SessionForm() {
  const { id } = useParams();
  const editing = Boolean(id);
  const navigate = useNavigate();
  const existing = useApi(() => get<{ session: MySession }>(`/sessions/${id}`).then((r) => r.session), id ?? 'new', editing);
  if (editing && existing.loading && !existing.data) return <Spinner label="Loading session" />;
  return <Form key={id ?? 'new'} initial={existing.data} id={id} onDone={() => navigate('/instructor/sessions')} />;
}

function Form({ initial, id, onDone }: { initial: MySession | null; id?: string; onDone: () => void }) {
  const a = initial?.availability;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<string>(initial?.category ?? CATEGORIES[0]);
  const [thumbnail, setThumbnail] = useState(initial?.thumbnailUrl);
  const [price, setPrice] = useState(initial ? String(initial.priceCents / 100) : '');
  const [minutes, setMinutes] = useState(String(initial?.durationMinutes ?? 60));
  const [seats, setSeats] = useState(String(initial?.maxParticipants ?? 1));
  const [timezone, setTimezone] = useState(a?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [windowDays, setWindowDays] = useState(String(a?.bookingWindowDays ?? 60));
  const [slots, setSlots] = useState<{ weekday: number; startTime: string }[]>(a?.weeklySlots ?? []);
  const [blocked, setBlocked] = useState<string[]>(a?.blockedDates ?? []);
  const [newTime, setNewTime] = useState<Record<number, string>>({});
  const [newBlock, setNewBlock] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);

  const addSlot = (weekday: number) => {
    const t = newTime[weekday];
    if (!t || slots.some((s) => s.weekday === weekday && s.startTime === t)) return;
    setSlots([...slots, { weekday, startTime: t }]);
    setNewTime({ ...newTime, [weekday]: '' });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true); setErrors({}); setFormError('');
    const body = {
      title, description, category, thumbnailUrl: thumbnail, priceCents: Math.round(Number(price) * 100), durationMinutes: Number(minutes),
      maxParticipants: Number(seats),
      availability: { timezone, weeklySlots: slots, blockedDates: blocked, bookingWindowDays: Number(windowDays) },
    };
    try {
      if (id) await http.put(`/sessions/${id}`, body); else await post('/sessions', body);
      toast.success(id ? 'Session updated' : 'Session created. Students can book it now.');
      onDone();
    } catch (err) {
      const info = errorInfo(err);
      setErrors(info.fields);
      setFormError(Object.keys(info.fields).length ? 'Please fix the highlighted fields.' : info.message);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally { setBusy(false); }
  };

  const err = (k: string) => errors[k] ?? errors[`availability.${k}`];
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link to="/instructor/sessions" className="text-sm text-muted hover:text-ink">← My sessions</Link>
      <h1 className="mt-3 font-serif text-4xl text-ink">{id ? 'Edit session' : 'Create a session'}</h1>
      <p className="mt-2 text-muted">Set what you teach, the price, and the weekly times you are free. Students book those times.</p>
      {formError ? <div role="alert" className="mt-6 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-ink">{formError}</div> : null}

      <form onSubmit={submit} className="mt-8 space-y-10" noValidate>
        <section className="space-y-5">
          <h2 className="font-semibold text-ink">About the session</h2>
          <Field label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} error={err('title')} />
          <div>
            <label htmlFor="desc" className="mb-1.5 block text-sm font-medium text-ink">Description</label>
            <textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={5} maxLength={2000}
              className={`w-full rounded-xl border bg-surface p-4 text-ink focus:border-accent focus:outline-none ${err('description') ? 'border-coral' : 'border-line'}`} />
            <p className={`mt-1.5 text-sm ${err('description') ? 'text-coral' : 'text-muted'}`}>{err('description') ?? 'What will students learn or do? At least 20 characters.'}</p>
          </div>
          <ImagePicker label="Cover picture (optional)" folder="sessions" maxSide={1280} value={thumbnail} onChange={setThumbnail}
            hint="Shown on the session card and page. A wide picture works best." />
          <div>
            <label htmlFor="cat" className="mb-1.5 block text-sm font-medium text-ink">Subject</label>
            <select id="cat" value={category} onChange={(e) => setCategory(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus:border-accent focus:outline-none">
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
        </section>

        <section className="space-y-5">
          <h2 className="font-semibold text-ink">Price and size</h2>
          <div className="grid gap-5 sm:grid-cols-3">
            <Field label="Price per seat (USD)" type="number" min={1} step="0.5" value={price} onChange={(e) => setPrice(e.target.value)} error={err('priceCents')} hint="From $1 to $500" />
            <div>
              <label htmlFor="mins" className="mb-1.5 block text-sm font-medium text-ink">Length</label>
              <select id="mins" value={minutes} onChange={(e) => setMinutes(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus:border-accent focus:outline-none">
                {Array.from({ length: 15 }, (_, i) => (i + 2) * 15).map((m) => <option key={m} value={m}>{m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}` : `${m} min`}</option>)}
              </select>
              {err('durationMinutes') ? <p role="alert" className="mt-1.5 text-sm text-coral">{err('durationMinutes')}</p> : null}
            </div>
            <div>
              <label htmlFor="seats" className="mb-1.5 block text-sm font-medium text-ink">Students per session</label>
              <select id="seats" value={seats} onChange={(e) => setSeats(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus:border-accent focus:outline-none">
                <option value="1">1 (one to one)</option>
                {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} (group)</option>)}
              </select>
            </div>
          </div>
        </section>

        <section className="space-y-5">
          <div>
            <h2 className="font-semibold text-ink">Your weekly hours</h2>
            <p className="mt-1 text-sm text-muted">Add the start times you are free each week. Each one lasts as long as your session.</p>
          </div>
          <div>
            <label htmlFor="tz" className="mb-1.5 block text-sm font-medium text-ink">Your time zone</label>
            <select id="tz" value={timezone} onChange={(e) => setTimezone(e.target.value)} className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-ink focus:border-accent focus:outline-none">
              {(zones().includes(timezone) ? zones() : [timezone, ...zones()]).map((z) => <option key={z}>{z}</option>)}
            </select>
          </div>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface">
            {DAYS.map((day, i) => {
              const wd = i + 1;
              const mine = slots.filter((s) => s.weekday === wd).sort((x, y) => x.startTime.localeCompare(y.startTime));
              return (
                <li key={day} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <span className="w-28 shrink-0 text-sm font-medium text-ink">{day}</span>
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    {mine.map((s) => (
                      <span key={s.startTime} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-3 pr-1.5 text-sm text-ink">
                        {to12(s.startTime)}
                        <button type="button" aria-label={`Remove ${day} ${to12(s.startTime)}`} onClick={() => setSlots(slots.filter((x) => x !== s))} className="grid size-5 place-items-center rounded-full hover:bg-coral/20"><X className="size-3.5" /></button>
                      </span>
                    ))}
                    {mine.length === 0 ? <span className="text-sm text-muted">Not available</span> : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="time" aria-label={`New ${day} time`} value={newTime[wd] ?? ''} onChange={(e) => setNewTime({ ...newTime, [wd]: e.target.value })}
                      className="h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none" />
                    <Button type="button" size="sm" variant="outline" onClick={() => addSlot(wd)} disabled={!newTime[wd]}><Plus className="size-4" aria-hidden /> Add</Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {err('weeklySlots') ? <p role="alert" className="text-sm text-coral">{err('weeklySlots')}</p> : null}
        </section>

        <section className="space-y-5">
          <h2 className="font-semibold text-ink">Days off and booking window</h2>
          <div>
            <p className="mb-1.5 text-sm font-medium text-ink">Dates you are unavailable</p>
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" aria-label="Date off" value={newBlock} min={new Date().toISOString().slice(0, 10)} onChange={(e) => setNewBlock(e.target.value)}
                className="h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none" />
              <Button type="button" size="sm" variant="outline" disabled={!newBlock || blocked.includes(newBlock)} onClick={() => { setBlocked([...blocked, newBlock].sort()); setNewBlock(''); }}><CalendarOff className="size-4" aria-hidden /> Block date</Button>
            </div>
            {blocked.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {blocked.map((d) => (
                  <span key={d} className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 py-1 pl-3 pr-1.5 text-sm text-ink">
                    {new Date(`${d}T00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                    <button type="button" aria-label={`Unblock ${d}`} onClick={() => setBlocked(blocked.filter((x) => x !== d))} className="grid size-5 place-items-center rounded-full hover:bg-coral/20"><X className="size-3.5" /></button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
          <Field label="How many days ahead can students book?" type="number" min={7} max={180} value={windowDays} onChange={(e) => setWindowDays(e.target.value)} error={err('bookingWindowDays')} hint="Between 7 and 180 days" className="max-w-xs" />
        </section>

        <div className="flex gap-3">
          <Button type="submit" size="lg" loading={busy}>{id ? 'Save changes' : 'Create session'}</Button>
          <Link to="/instructor/sessions" className="inline-flex h-14 items-center px-5 text-sm font-medium text-muted hover:text-ink">Cancel</Link>
        </div>
      </form>
    </div>
  );
}
