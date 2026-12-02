import { useEffect, useState } from 'react';
import { Copy, LogOut, ShieldCheck, UserMinus } from 'lucide-react';
import toast from 'react-hot-toast';
import { del, get, post, errorInfo } from '@/lib/http';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Avatar } from './Avatar';
import type { Conversation, Member } from '@/types/chat';

export function GroupInfo({ conversation: c, meId, open, onClose, onLeft }: {
  conversation: Conversation; meId: string; open: boolean; onClose: () => void; onLeft: () => void;
}) {
  const [members, setMembers] = useState<Member[]>([]);
  const [emails, setEmails] = useState('');
  const [busy, setBusy] = useState(false);
  const admin = c.myRole === 'admin';

  const load = () => get<{ members: Member[] }>(`/chat/conversations/${c._id}/members`).then((r) => setMembers(r.members)).catch(() => undefined);
  useEffect(() => { if (open) load(); }, [open, c._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const add = async () => {
    setBusy(true);
    try {
      await post(`/chat/conversations/${c._id}/members`, { emails: emails.split(/[\s,;]+/).filter(Boolean) });
      setEmails(''); toast.success('Added'); load();
    } catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(false); }
  };
  const remove = async (id: string) => { try { await del(`/chat/conversations/${c._id}/members/${id}`); load(); } catch (e) { toast.error(errorInfo(e).message); } };
  const leave = async () => { try { await post(`/chat/conversations/${c._id}/leave`); onLeft(); } catch (e) { toast.error(errorInfo(e).message); } };
  const copy = async () => {
    if (!c.inviteLink) return;
    await navigator.clipboard.writeText(c.inviteLink).catch(() => undefined);
    toast.success('Invite link copied');
  };

  return (
    <Modal open={open} onClose={onClose} title={c.name ?? 'Group'}>
      {c.bio ? <p className="mt-2 text-sm text-muted">{c.bio}</p> : null}
      <h3 className="mt-5 text-sm font-semibold text-ink">{members.length} members</h3>
      <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto">
        {members.map((m) => (
          <li key={m.user._id} className="flex items-center gap-3 rounded-xl p-2">
            <Avatar name={m.user.name} src={m.user.avatarUrl} size="sm" />
            <span className="min-w-0 flex-1 truncate text-sm text-ink">{m.user.name}{m.user._id === meId ? ' (you)' : ''}</span>
            {m.role === 'admin' ? <ShieldCheck className="size-4 text-accent" aria-label="Admin" /> : null}
            {admin && m.user._id !== meId ? <button onClick={() => remove(m.user._id)} aria-label={`Remove ${m.user.name}`} className="grid size-7 place-items-center rounded-full text-muted hover:text-coral"><UserMinus className="size-4" /></button> : null}
          </li>
        ))}
      </ul>
      {admin ? (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="flex gap-2">
            <input value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="Add by email" aria-label="Add people by email"
              className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none" />
            <Button size="sm" loading={busy} disabled={!emails.trim()} onClick={add}>Add</Button>
          </div>
          {c.inviteLink ? <Button variant="outline" size="sm" className="w-full" onClick={copy}><Copy className="size-4" aria-hidden /> Copy invite link</Button> : null}
        </div>
      ) : null}
      <Button variant="danger" size="sm" className="mt-5 w-full" onClick={leave}><LogOut className="size-4" aria-hidden /> Leave group</Button>
    </Modal>
  );
}
