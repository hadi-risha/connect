import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, GraduationCap, Search, Users, Video } from 'lucide-react';
import { LinkButton } from '@/components/ui/Button';
import { useAppSelector } from '@/hooks/redux';

const categories = [
  'Science', 'Technology', 'Mathematics', 'History', 'Languages',
  'Business', 'Finance', 'Personal development', 'Arts',
];

const steps = [
  { icon: Search, title: 'Find a session', text: 'Search by subject, filter by price and rating, and read what the instructor covers.' },
  { icon: CalendarCheck, title: 'Pick a time and pay', text: 'Choose a slot that fits your week. Your spot is held while you pay securely.' },
  { icon: Video, title: 'Meet live', text: 'Join the video room from your bookings. Chat with your instructor before and after.' },
];

export default function Landing() {
  const user = useAppSelector((s) => s.auth.user);
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative mx-auto flex max-w-5xl flex-col items-center px-4 pb-20 pt-16 text-center sm:px-6 sm:pt-24 lg:pt-28">
          <p className="rise rounded-full border border-line bg-surface px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
            Live sessions · One to one or small groups
          </p>
          <h1 className="rise mt-7 font-serif text-[2.6rem] leading-[1.08] text-ink [animation-delay:80ms] sm:text-6xl lg:text-7xl">
            An Easier, More Powerful Platform To Grow{' '}
            <span className="relative inline-block">
              Skills
              <span className="absolute -bottom-1 left-0 h-1 w-full rounded bg-ink" aria-hidden />
              <span className="absolute -bottom-2.5 left-0 h-0.5 w-full rounded bg-accent" aria-hidden />
            </span>
          </h1>
          <p className="rise mt-9 max-w-2xl text-lg leading-relaxed text-muted [animation-delay:160ms] sm:text-xl">
            Learn in-demand skills, gain practical knowledge, and advance your career with a platform built for modern learners.
          </p>
          <div className="rise mt-10 flex flex-col items-center gap-3 [animation-delay:240ms] sm:flex-row">
            <LinkButton to="/sessions" variant="mint" size="lg">Explore</LinkButton>
            {!user ? (
              <LinkButton to="/signup" variant="outline" size="lg">Create free account</LinkButton>
            ) : null}
          </div>
        </div>

        <div className="relative border-y border-line bg-surface/70 py-5" aria-label="Subjects">
          <div className="flex w-max gap-3 [animation:marquee_38s_linear_infinite] hover:[animation-play-state:paused]">
            {[...categories, ...categories].map((c, i) => (
              <Link
                key={`${c}-${i}`}
                to={`/sessions?category=${encodeURIComponent(c)}`}
                className="rounded-full border border-line bg-bg px-5 py-2 text-sm font-medium text-ink transition hover:border-accent hover:text-accent"
              >
                {c}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-serif text-3xl text-ink sm:text-4xl">From curious to booked in three steps</h2>
          <p className="mt-3 text-muted">No long courses to commit to. Book the session you need, when you need it.</p>
        </div>
        <ol className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="rounded-3xl border border-line bg-surface p-7 shadow-card">
              <div className="flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-accent">
                  <Icon className="size-6" aria-hidden />
                </span>
                <span className="font-serif text-4xl text-line">{i + 1}</span>
              </div>
              <h3 className="mt-6 text-lg font-semibold text-ink">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="grid items-center gap-10 overflow-hidden rounded-[2rem] bg-brand p-8 text-white sm:p-12 lg:grid-cols-2">
          <div>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-mint">
              <GraduationCap className="size-5" aria-hidden /> For instructors
            </span>
            <h2 className="mt-4 font-serif text-3xl leading-tight sm:text-4xl">Share what you know and get paid for it.</h2>
            <p className="mt-4 max-w-md text-white/70">
              Set your weekly availability once. Students book the times you are free, and you see every payment in your earnings page.
            </p>
            <div className="mt-8"><LinkButton to="/signup" size="lg">Apply to teach <ArrowRight className="size-4" aria-hidden /></LinkButton></div>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {[
              { icon: CalendarCheck, t: 'You set the hours' },
              { icon: Users, t: 'One to one or small groups' },
              { icon: Video, t: 'Built-in video room' },
              { icon: GraduationCap, t: 'Reviewed by our team' },
            ].map(({ icon: Icon, t }) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/5 p-4 text-sm font-medium">
                <Icon className="size-5 text-mint" aria-hidden /> {t}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
