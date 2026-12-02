import { useEffect, useState } from 'react';
import { Info, TriangleAlert, X } from 'lucide-react';
import { get } from '@/lib/http';
import { useAppSelector } from '@/hooks/redux';
import type { Announcement } from '@/types/chat';

const KEY = 'connect-dismissed-announcements';
const read = (): string[] => {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
};

/** Messages from the Connect team, shown under the header until dismissed or expired. */
export function AnnouncementBanner() {
  const uid = useAppSelector((s) => s.auth.user?.id);
  const [items, setItems] = useState<Announcement[]>([]);
  const [dismissed, setDismissed] = useState<string[]>(read);

  useEffect(() => {
    if (!uid) { setItems([]); return; }
    get<{ announcements: Announcement[] }>('/notifications/announcements').then((r) => setItems(r.announcements)).catch(() => undefined);
  }, [uid]);

  const shown = items.filter((a) => !dismissed.includes(a._id));
  if (shown.length === 0) return null;

  const dismiss = (id: string) => {
    const next = [...dismissed, id];
    setDismissed(next);
    try { localStorage.setItem(KEY, JSON.stringify(next.slice(-50))); } catch { /* not saved in private mode */ }
  };

  return (
    <div role="region" aria-label="Announcements">
      {shown.map((a) => (
        <div key={a._id} className={`flex items-start gap-3 px-4 py-2.5 text-sm sm:px-6 ${a.level === 'warning' ? 'bg-amber-400 text-[#2b1d00]' : 'bg-mint text-[#04281c]'}`}>
          {a.level === 'warning' ? <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> : <Info className="mt-0.5 size-4 shrink-0" aria-hidden />}
          <p className="flex-1"><b>{a.title}.</b> {a.message}</p>
          <button onClick={() => dismiss(a._id)} aria-label="Dismiss announcement" className="grid size-6 shrink-0 place-items-center rounded-full hover:bg-black/10"><X className="size-4" /></button>
        </div>
      ))}
    </div>
  );
}
