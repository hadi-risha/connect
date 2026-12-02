import { Users } from 'lucide-react';
import { initials } from '@/lib/format';

export function Avatar({ name, group, online, size = 'md' }: { name: string; group?: boolean; online?: boolean; size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'size-8 text-xs' : 'size-11 text-sm';
  return (
    <span className="relative inline-grid shrink-0">
      <span className={`grid place-items-center rounded-full bg-brand font-bold text-white ${dim}`} aria-hidden>
        {group ? <Users className="size-1/2" /> : initials(name)}
      </span>
      {online ? <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-surface bg-mint" aria-label="Online" /> : null}
    </span>
  );
}
