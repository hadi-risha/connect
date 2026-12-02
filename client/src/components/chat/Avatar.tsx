import { Users } from 'lucide-react';
import { initials } from '@/lib/format';
import { thumb } from '@/lib/upload';

export function Avatar({ name, src, group, online, size = 'md' }: { name: string; src?: string; group?: boolean; online?: boolean; size?: 'sm' | 'md' }) {
  const dim = size === 'sm' ? 'size-8 text-xs' : 'size-11 text-sm';
  return (
    <span className="relative inline-grid shrink-0">
      <span className={`grid place-items-center overflow-hidden rounded-full bg-brand font-bold text-white ${dim}`} aria-hidden>
        {src && !group ? <img src={thumb(src, 96)} alt="" className="size-full object-cover" loading="lazy" /> : group ? <Users className="size-1/2" /> : initials(name)}
      </span>
      {online ? <span className="absolute bottom-0 right-0 size-3 rounded-full border-2 border-surface bg-mint" aria-label="Online" /> : null}
    </span>
  );
}
