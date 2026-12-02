import { Link } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarCheck, Flag, GraduationCap, Presentation, Users, Wallet } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Spinner } from '@/components/ui/Spinner';
import { money } from '@/lib/format';
import type { Dashboard as D } from '@/types/admin';

export default function Dashboard() {
  const q = useApi(() => get<D>('/admin/dashboard'), 'dash');
  if (q.loading && !q.data) return <Spinner label="Loading dashboard" />;
  const d = q.data;
  if (!d) return <p className="text-muted">{q.error || 'No data'}</p>;
  const cur = d.revenue.currency;
  const stats = [
    { icon: Users, label: 'Users', value: d.users.total, note: `${d.users.newLast7Days} new this week · ${d.users.blocked} blocked` },
    { icon: Presentation, label: 'Live sessions', value: d.sessions.active, note: `${d.sessions.archived} archived` },
    { icon: CalendarCheck, label: 'Bookings', value: d.bookings.total, note: `${d.bookings.upcoming} upcoming · ${d.bookings.completed} done` },
    { icon: Wallet, label: 'Net revenue', value: money(d.revenue.netCents, cur), note: `${money(d.revenue.last30DaysNetCents, cur)} in 30 days` },
  ];
  const data = d.daily.map((x) => ({ ...x, label: new Date(`${x.date}T00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }), net: x.netCents / 100 }));

  return (
    <div className="space-y-8">
      <header><h1 className="font-serif text-4xl text-ink">Dashboard</h1><p className="mt-2 text-muted">How Connect is doing.</p></header>

      {d.attention.pendingApplications + d.attention.openReports > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {d.attention.pendingApplications > 0 ? <Attention to="/admin/applications" icon={GraduationCap} text={`${d.attention.pendingApplications} instructor application${d.attention.pendingApplications === 1 ? '' : 's'} waiting`} /> : null}
          {d.attention.openReports > 0 ? <Attention to="/admin/reports" icon={Flag} text={`${d.attention.openReports} open chat report${d.attention.openReports === 1 ? '' : 's'}`} /> : null}
        </div>
      ) : null}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, note }) => (
          <li key={label} className="rounded-3xl border border-line bg-surface p-5 shadow-card">
            <Icon className="size-5 text-accent" aria-hidden />
            <p className="mt-3 text-sm text-muted">{label}</p>
            <p className="mt-1 text-3xl font-semibold text-ink">{value}</p>
            <p className="mt-1.5 text-xs text-muted">{note}</p>
          </li>
        ))}
      </ul>

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
        <h2 className="font-semibold text-ink">Last 30 days</h2>
        <p className="text-sm text-muted">Net revenue per day (USD)</p>
        <div className="mt-4 h-64" role="img" aria-label="Chart of net revenue for each of the last 30 days">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: -10, right: 8, top: 8 }}>
              <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity={0.35} /><stop offset="100%" stopColor="var(--accent)" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} interval={4} />
              <YAxis tick={{ fill: 'var(--muted)', fontSize: 11 }} tickLine={false} axisLine={false} allowDecimals={false} />
              <Tooltip contentStyle={{ background: 'var(--surface)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' }} formatter={(v) => [`$${v}`, 'Net']} />
              <Area type="monotone" dataKey="net" stroke="var(--accent)" strokeWidth={2} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <List title="Top subjects" empty="No bookings yet" rows={d.topCategories.map((c) => [c.category, `${c.bookings} booking${c.bookings === 1 ? '' : 's'}`])} />
        <List title="Top instructors" empty="No bookings yet" rows={d.topInstructors.map((i) => [i.name, `${i.bookings} · ${money(i.earnedCents, cur)}`])} />
      </div>
    </div>
  );
}

const Attention = ({ to, icon: Icon, text }: { to: string; icon: typeof Flag; text: string }) => (
  <Link to={to} className="flex items-center gap-3 rounded-2xl border border-accent/40 bg-surface-2 p-4 text-sm font-medium text-ink transition hover:border-accent">
    <Icon className="size-5 text-accent" aria-hidden /> {text} <span className="ml-auto text-accent">Review →</span>
  </Link>
);

function List({ title, rows, empty }: { title: string; rows: string[][]; empty: string }) {
  return (
    <section className="rounded-3xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <h2 className="font-semibold text-ink">{title}</h2>
      {rows.length === 0 ? <p className="mt-4 text-sm text-muted">{empty}</p> : (
        <ol className="mt-4 divide-y divide-line">{rows.map(([a, b], i) => (
          <li key={a} className="flex items-center justify-between gap-4 py-2.5 text-sm"><span className="text-ink">{i + 1}. {a}</span><span className="text-muted">{b}</span></li>
        ))}</ol>
      )}
    </section>
  );
}
