import { useEffect, useState } from 'react';
import { Search, UsersRound } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { useDebounced } from '@/hooks/useApi';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Avatar } from './Avatar';
import type { Conversation, SearchResult } from '@/types/chat';

export function NewChatDialog({ open, onClose, onOpen, role, onGroup }: {
  open: boolean; onClose: () => void; onOpen: (id: string) => void; role: string; onGroup: () => void;
}) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const term = useDebounced(q.trim());

  useEffect(() => {
    if (!open) { setQ(''); setResults([]); setSearched(false); }
  }, [open]);

  useEffect(() => {
    if (term.length < 2) { setResults([]); setSearched(false); return; }
    get<{ results: SearchResult[] }>('/chat/search', { q: term }).then((r) => { setResults(r.results); setSearched(true); }).catch(() => undefined);
  }, [term]);

  const start = async (r: SearchResult) => {
    if (r.conversationId) return onOpen(r.conversationId);
    try {
      const res = await post<{ conversation: Conversation }>('/chat/conversations/direct', { userId: r._id });
      onOpen(res.data.conversation._id);
    } catch (e) { toast.error(errorInfo(e).message); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Start a chat">
      <p className="mt-2 text-sm text-muted">
        {role === 'student' ? 'Search for an instructor by name.' : 'Search for a student who has booked with you.'}
      </p>
      <div className="relative mt-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type at least 2 letters" aria-label="Search people"
          className="h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-ink focus:border-accent focus:outline-none" />
      </div>
      <ul className="mt-3 max-h-64 space-y-1 overflow-y-auto">
        {results.map((r) => (
          <li key={r._id}>
            <button onClick={() => start(r)} className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left hover:bg-surface-2">
              <Avatar name={r.name} src={r.avatarUrl} />
              <span className="min-w-0"><span className="block font-medium text-ink">{r.name}</span>
                {r.headline ? <span className="block truncate text-xs text-muted">{r.headline}</span> : null}</span>
            </button>
          </li>
        ))}
        {searched && results.length === 0 ? <li className="p-3 text-sm text-muted">{role === 'student' ? 'No instructor found with that name.' : 'No student of yours found with that name.'}</li> : null}
      </ul>
      <div className="mt-4 border-t border-line pt-4">
        <Button variant="outline" className="w-full" onClick={onGroup}><UsersRound className="size-4" aria-hidden /> Create a group instead</Button>
      </div>
    </Modal>
  );
}

export function CreateGroupDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [emails, setEmails] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (open) { setName(''); setBio(''); setEmails(''); setError(''); } }, [open]);

  const create = async () => {
    setBusy(true); setError('');
    try {
      const memberEmails = emails.split(/[\s,;]+/).map((e) => e.trim()).filter(Boolean);
      const res = await post<{ conversation: Conversation }>('/chat/conversations/group', { name, bio: bio || undefined, memberEmails });
      toast.success('Group created');
      onCreated(res.data.conversation._id);
    } catch (e) {
      const info = errorInfo(e);
      setError(info.fields.name || info.fields.memberEmails || info.message);
    } finally { setBusy(false); }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create a group">
      <div className="mt-4 space-y-4">
        <Field label="Group name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
        <Field label="What is it about? (optional)" value={bio} onChange={(e) => setBio(e.target.value)} maxLength={300} />
        <div>
          <label htmlFor="emails" className="mb-1.5 block text-sm font-medium text-ink">Add people by email (optional)</label>
          <textarea id="emails" value={emails} onChange={(e) => setEmails(e.target.value)} rows={2} placeholder="one@example.com, two@example.com"
            className="w-full rounded-xl border border-line bg-surface p-3 text-ink focus:border-accent focus:outline-none" />
          <p className="mt-1 text-xs text-muted">You can also share an invite link after creating the group.</p>
        </div>
        {error ? <p role="alert" className="text-sm text-coral">{error}</p> : null}
        <Button className="w-full" loading={busy} disabled={name.trim().length < 2} onClick={create}>Create group</Button>
      </div>
    </Modal>
  );
}
