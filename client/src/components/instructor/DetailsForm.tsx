import { useState, type FormEvent } from 'react';
import { Field } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import { CATEGORIES } from '@/types/session';
import type { InstructorDetails } from '@/types/instructor';

/** The details an instructor is judged on and shows on their profile. Used to apply and to edit later. */
export function DetailsForm({ initial, submitLabel, onSubmit }: {
  initial?: Partial<InstructorDetails>;
  submitLabel: string;
  onSubmit: (d: InstructorDetails) => Promise<Record<string, string> | void>;
}) {
  const [headline, setHeadline] = useState(initial?.headline ?? '');
  const [bio, setBio] = useState(initial?.bio ?? '');
  const [expertise, setExpertise] = useState<string[]>(initial?.expertise ?? []);
  const [years, setYears] = useState(String(initial?.experienceYears ?? ''));
  const [languages, setLanguages] = useState((initial?.languages ?? ['English']).join(', '));
  const [education, setEducation] = useState(initial?.education ?? '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const toggle = (c: string) => setExpertise((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : cur.length < 5 ? [...cur, c] : cur));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const result = await onSubmit({
      headline, bio, expertise: expertise as InstructorDetails['expertise'], experienceYears: Number(years || 0),
      languages: languages.split(',').map((l) => l.trim()).filter(Boolean), education: education.trim() || undefined,
    });
    setErrors(result ?? {});
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      <Field label="Headline" value={headline} onChange={(e) => setHeadline(e.target.value)} maxLength={100} error={errors.headline}
        hint="One line students see first, e.g. Physics teacher with 9 years of experience" />
      <div>
        <label htmlFor="bio" className="mb-1.5 block text-sm font-medium text-ink">About you</label>
        <textarea id="bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={5} maxLength={1500}
          aria-invalid={Boolean(errors.bio)} className={`w-full rounded-xl border bg-surface p-4 text-ink focus:border-accent focus:outline-none ${errors.bio ? 'border-coral' : 'border-line'}`} />
        <p className={`mt-1.5 text-sm ${errors.bio ? 'text-coral' : 'text-muted'}`}>{errors.bio ?? `${bio.length}/1500. At least 50 characters about your background and how you teach.`}</p>
      </div>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-ink">What do you teach? <span className="font-normal text-muted">(up to 5)</span></legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={expertise.includes(c)} onClick={() => toggle(c)}
              className={`rounded-full border px-4 py-2 text-sm transition ${expertise.includes(c) ? 'border-accent bg-accent text-accent-ink' : 'border-line bg-surface text-ink hover:border-accent'}`}>{c}</button>
          ))}
        </div>
        {errors.expertise ? <p role="alert" className="mt-1.5 text-sm text-coral">{errors.expertise}</p> : null}
      </fieldset>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Years of experience" type="number" min={0} max={60} value={years} onChange={(e) => setYears(e.target.value)} error={errors.experienceYears} />
        <Field label="Languages you teach in" value={languages} onChange={(e) => setLanguages(e.target.value)} error={errors.languages} hint="Separate with commas" />
      </div>
      <Field label="Education (optional)" value={education} onChange={(e) => setEducation(e.target.value)} maxLength={300} error={errors.education} />
      <Button type="submit" size="lg" loading={busy}>{submitLabel}</Button>
    </form>
  );
}
