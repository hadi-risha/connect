import { CalendarCheck, CreditCard, GraduationCap, RefreshCcw, Search, Video } from 'lucide-react';
import { LinkButton } from '@/components/ui/Button';

const students = [
  { icon: Search, title: 'Find a session', text: 'Browse by subject or search for exactly what you need. Every session shows its length, price and whether it is one to one or a group.' },
  { icon: CalendarCheck, title: 'Pick a time', text: 'Choose a day and time that is free for both of you. Times appear in your own time zone, so there is no maths.' },
  { icon: CreditCard, title: 'Pay securely', text: 'Your seat is held for 15 minutes while you pay by card. If you do not finish, the seat is released.' },
  { icon: Video, title: 'Join live', text: 'Open the video room from My bookings. It opens 10 minutes before the start, and you can chat with your instructor any time.' },
];

const rules = [
  ['More than 24 hours before', 'Full refund'],
  ['Between 24 and 2 hours before', '50% refund'],
  ['Less than 2 hours before', 'No refund'],
  ['Your instructor cancels', 'Always a full refund'],
];

export default function HowItWorks() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
      <header className="max-w-2xl">
        <h1 className="font-serif text-4xl text-ink sm:text-5xl">How Connect works</h1>
        <p className="mt-4 text-lg text-muted">Book a live session with an instructor in a few minutes. No subscriptions.</p>
      </header>

      <ol className="mt-12 grid gap-5 sm:grid-cols-2">
        {students.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="flex gap-5 rounded-3xl border border-line bg-surface p-6 shadow-card">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-surface-2 text-accent"><Icon className="size-6" aria-hidden /></span>
            <div><h2 className="font-semibold text-ink">{i + 1}. {title}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{text}</p></div>
          </li>
        ))}
      </ol>

      <section className="mt-16 grid gap-8 lg:grid-cols-2">
        <div>
          <h2 className="flex items-center gap-3 font-serif text-2xl text-ink"><RefreshCcw className="size-6 text-accent" aria-hidden /> If plans change</h2>
          <p className="mt-3 text-muted">Cancel from My bookings. The refund depends on how close the session is.</p>
          <dl className="mt-6 divide-y divide-line rounded-2xl border border-line bg-surface">
            {rules.map(([when, what]) => (
              <div key={when} className="flex items-center justify-between gap-4 px-5 py-3.5 text-sm">
                <dt className="text-muted">{when}</dt><dd className="font-semibold text-ink">{what}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="rounded-3xl bg-brand p-8 text-white">
          <GraduationCap className="size-8 text-mint" aria-hidden />
          <h2 className="mt-4 font-serif text-2xl">Want to teach?</h2>
          <p className="mt-3 text-white/70">Create your account, then apply to become an instructor. Our team reviews every application. Once approved you set your weekly hours and start receiving bookings.</p>
          <div className="mt-6"><LinkButton to="/signup">Create an account</LinkButton></div>
        </div>
      </section>
    </div>
  );
}
