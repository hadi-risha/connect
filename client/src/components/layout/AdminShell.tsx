import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, Bot, Flag, GraduationCap, Megaphone, Users } from 'lucide-react';

const items = [
  { to: '/admin/home', label: 'Dashboard', icon: BarChart3, end: true },
  { to: '/admin/applications', label: 'Applications', icon: GraduationCap },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/reports', label: 'Chat reports', icon: Flag },
  { to: '/admin/announcements', label: 'Announcements', icon: Megaphone },
  { to: '/admin/ai-ratings', label: 'AI ratings', icon: Bot },
];

/** Sidebar on large screens, a scrolling tab row on small ones. */
export function AdminShell() {
  const cls = ({ isActive }: { isActive: boolean }) =>
    `flex shrink-0 items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium transition ${isActive ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-surface-2'}`;
  return (
    <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[220px_1fr]">
      <nav aria-label="Admin" className="flex gap-2 overflow-x-auto pb-1 lg:sticky lg:top-24 lg:flex-col lg:self-start lg:overflow-visible">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={cls}><Icon className="size-4" aria-hidden /> {label}</NavLink>
        ))}
      </nav>
      <div className="min-w-0"><Outlet /></div>
    </div>
  );
}
