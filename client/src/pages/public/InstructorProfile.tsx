import { Link, useParams } from 'react-router-dom';
import { Award, Languages, GraduationCap, Presentation } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { SessionCard, SessionCardSkeleton } from '@/components/session/SessionCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { initials } from '@/lib/format';
import { NotFound } from '@/pages/common/StatusPage';
import type { Paginated, PublicInstructor, SessionListItem } from '@/types/session';

export default function InstructorProfile() {
  const { id = '' } = useParams();
  const person = useApi(() => get<{ instructor: PublicInstructor }>(`/instructors/${id}`), id);
  const sessions = useApi(() => get<Paginated<SessionListItem>>('/sessions', { instructorId: id, hideBooked: 'false', limit: 12 }), id);

  if (person.loading && !person.data) return <Spinner label="Loading profile" />;
  if (!person.data) return <NotFound />;
  const p = person.data.instructor;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-col items-start gap-6 sm:flex-row sm:items-center">
        <span className="grid size-24 shrink-0 place-items-center rounded-full bg-brand text-3xl font-bold text-white">{initials(p.name)}</span>
        <div>
          <h1 className="font-serif text-4xl text-ink sm:text-5xl">{p.name}</h1>
          <p className="mt-2 text-lg text-muted">{p.profile.headline}</p>
        </div>
      </header>

      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_320px]">
        <section>
          <h2 className="text-lg font-semibold text-ink">About</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-muted">{p.profile.bio}</p>
        </section>
        <aside className="space-y-4 rounded-3xl border border-line bg-surface p-6 text-sm shadow-card">
          <Fact icon={Award} label="Experience" value={`${p.profile.experienceYears} years`} />
          <Fact icon={Presentation} label="Teaches" value={p.profile.expertise.join(', ')} />
          <Fact icon={Languages} label="Languages" value={p.profile.languages.join(', ')} />
          {p.profile.education ? <Fact icon={GraduationCap} label="Education" value={p.profile.education} /> : null}
        </aside>
      </div>

      <h2 className="mt-14 font-serif text-2xl text-ink">Sessions by {p.name.split(' ')[0]}</h2>
      <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {sessions.loading && !sessions.data ? Array.from({ length: 3 }, (_, i) => <SessionCardSkeleton key={i} />) : null}
        {sessions.data?.items.map((s) => <SessionCard key={s._id} session={s} />)}
      </div>
      {sessions.data && sessions.data.items.length === 0 ? (
        <div className="mt-6"><EmptyState icon={Presentation} title="No sessions right now" text="This instructor has no live sessions at the moment."
          action={<Link to="/sessions" className="font-semibold text-accent hover:underline">Browse other sessions</Link>} /></div>
      ) : null}
    </div>
  );
}

function Fact({ icon: Icon, label, value }: { icon: typeof Award; label: string; value: string }) {
  return (
    <div className="flex gap-3">
      <Icon className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
      <div><p className="text-muted">{label}</p><p className="font-medium text-ink">{value}</p></div>
    </div>
  );
}
