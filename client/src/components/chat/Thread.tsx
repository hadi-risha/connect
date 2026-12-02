import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, Ban, Check, Flag, ImagePlus, Info, Loader2, Pencil, Send, SmilePlus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { getSocket, request } from '@/lib/socket';
import { Modal } from '@/components/ui/Modal';
import { thumb, uploadImage } from '@/lib/upload';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Avatar } from './Avatar';
import { GroupInfo } from './GroupInfo';
import { REACTIONS, type Conversation, type Message } from '@/types/chat';

const clock = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const today = new Date();
  const yest = new Date(Date.now() - 86_400_000);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yest.toDateString()) return 'Yesterday';
  return d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
};

export function Thread({ conversation: c, meId, online, onBack, onClosed }: {
  conversation: Conversation; meId: string; online: boolean; onBack: () => void; onClosed: () => void;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [editing, setEditing] = useState<Message | null>(null);
  const [typing, setTyping] = useState(false);
  const [info, setInfo] = useState(false);
  const [sending, setSending] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const [report, setReport] = useState<Message | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const group = c.type === 'group';
  const title = group ? c.name ?? 'Group' : c.other?.name ?? 'Chat';
  const blocked = c.blocked?.byMe || c.blocked?.byOther;

  const markRead = useCallback(() => void request('conversation:read', { conversationId: c._id }).catch(() => undefined), [c._id]);

  useEffect(() => {
    setMessages([]); setLoading(true); setEditing(null); setText(''); stick.current = true;
    get<{ messages: Message[]; hasMore: boolean }>(`/chat/conversations/${c._id}/messages`, { limit: 30 })
      .then((r) => { setMessages(r.messages); setHasMore(r.hasMore); markRead(); })
      .catch(() => undefined).finally(() => setLoading(false));
  }, [c._id, markRead]);

  useEffect(() => {
    const s = getSocket();
    const onNew = (m: Message) => {
      if (m.conversationId !== c._id) return;
      if (m.sender._id !== meId) setTyping(false);
      setMessages((cur) => (cur.some((x) => x._id === m._id) ? cur : [...cur, m]));
      if (m.sender._id !== meId) markRead();
    };
    const onUpdated = (m: Message) => m.conversationId === c._id && setMessages((cur) => cur.map((x) => (x._id === m._id ? m : x)));
    let typingOff: ReturnType<typeof setTimeout> | undefined;
    const onTyping = (t: { conversationId: string; isTyping: boolean }) => {
      if (t.conversationId !== c._id) return;
      setTyping(t.isTyping);
      clearTimeout(typingOff);
      // if the "stopped typing" signal never comes (closed tab, lost connection), do not stay stuck
      if (t.isTyping) typingOff = setTimeout(() => setTyping(false), 6000);
    };
    s.on('message:new', onNew); s.on('message:updated', onUpdated); s.on('typing', onTyping);
    return () => { clearTimeout(typingOff); s.off('message:new', onNew); s.off('message:updated', onUpdated); s.off('typing', onTyping); };
  }, [c._id, meId, markRead]);

  useLayoutEffect(() => { if (stick.current) bottom.current?.scrollIntoView({ block: 'end' }); }, [messages, typing]);

  const older = async () => {
    const first = messages[0];
    if (!first) return;
    const el = scroller.current;
    const before = el?.scrollHeight ?? 0;
    stick.current = false;
    const r = await get<{ messages: Message[]; hasMore: boolean }>(`/chat/conversations/${c._id}/messages`, { before: first._id, limit: 30 });
    setMessages((cur) => [...r.messages, ...cur]);
    setHasMore(r.hasMore);
    requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - before; });
  };

  const onScroll = () => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const onType = (v: string) => {
    setText(v);
    if (blocked) return;
    void request('typing', { conversationId: c._id, isTyping: true }).catch(() => undefined);
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => void request('typing', { conversationId: c._id, isTyping: false }).catch(() => undefined), 2000);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    setText('');
    stick.current = true;
    try {
      if (editing) {
        await request('message:edit', { messageId: editing._id, text: value });
        setEditing(null);
      } else {
        await request('message:send', { conversationId: c._id, text: value, clientId: crypto.randomUUID() });
      }
    } catch (err) {
      setText(value);
      toast.error(err instanceof Error ? err.message : 'Could not send');
    }
  };

  const sendImage = async (file?: File) => {
    if (!file) return;
    setSending(true);
    stick.current = true;
    try {
      const url = await uploadImage(file, { folder: 'chat', maxSide: 1600 });
      await request('message:send', { conversationId: c._id, imageUrl: url, clientId: crypto.randomUUID() });
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Could not send the picture'); }
    finally { setSending(false); if (fileInput.current) fileInput.current.value = ''; }
  };

  const act = (event: string, payload: object) => request(event, payload).catch((err: Error) => toast.error(err.message));

  const toggleBlock = async () => {
    try { await post(`/chat/conversations/${c._id}/${c.blocked?.byMe ? 'unblock' : 'block'}`); toast.success(c.blocked?.byMe ? 'Unblocked' : 'Blocked'); }
    catch (e) { toast.error(errorInfo(e).message); }
  };

  let lastDay = '';
  const lastMine = [...messages].reverse().find((m) => m.sender._id === meId && !m.deleted);
  const seen = !group && lastMine && c.otherLastReadAt && Date.parse(c.otherLastReadAt) >= Date.parse(lastMine.createdAt);

  return (
    <section className="flex h-full min-h-0 flex-col" aria-label={`Chat with ${title}`}>
      <header className="flex items-center gap-3 border-b border-line bg-surface px-3 py-3 sm:px-5">
        <button onClick={onBack} aria-label="Back to chats" className="grid size-9 place-items-center rounded-full hover:bg-surface-2 md:hidden"><ArrowLeft className="size-5" /></button>
        <Avatar name={title} src={c.other?.avatarUrl} group={group} online={online} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-ink">{title}</h2>
          <p className="truncate text-xs text-muted">{typing ? 'typing…' : group ? `${c.memberCount} members` : online ? 'Online' : 'Offline'}</p>
        </div>
        {group ? (
          <button onClick={() => setInfo(true)} aria-label="Group info" className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2"><Info className="size-5" /></button>
        ) : (
          <button onClick={toggleBlock} aria-label={c.blocked?.byMe ? 'Unblock' : 'Block'} title={c.blocked?.byMe ? 'Unblock' : 'Block'} className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2"><Ban className="size-5" /></button>
        )}
      </header>

      <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 space-y-1 overflow-y-auto bg-bg px-3 py-4 sm:px-6">
        {loading ? <Spinner label="Loading messages" /> : null}
        {hasMore ? <div className="pb-2 text-center"><Button variant="ghost" size="sm" onClick={older}>Load older messages</Button></div> : null}
        {!loading && messages.length === 0 ? <p className="py-16 text-center text-sm text-muted">No messages yet. Say hello 👋</p> : null}
        {messages.map((m) => {
          const day = dayLabel(m.createdAt);
          const header = day !== lastDay ? <p key={`d-${m._id}`} className="py-3 text-center text-xs font-medium text-muted">{day}</p> : null;
          lastDay = day;
          const mine = m.sender._id === meId;
          if (m.type === 'system') return <div key={m._id}>{header}<p className="py-1 text-center text-xs text-muted">{m.text}</p></div>;
          return (
            <div key={m._id}>
              {header}
              <Bubble m={m} mine={mine} showName={group && !mine} meId={meId}
                onEdit={() => { setEditing(m); setText(m.text ?? ''); }}
                onDelete={() => act('message:delete', { messageId: m._id })}
                onReact={(emoji) => act('message:react', { messageId: m._id, emoji })}
                onReport={() => setReport(m)} />
            </div>
          );
        })}
        {seen ? <p className="pr-1 text-right text-xs text-muted">Seen</p> : null}
        <div ref={bottom} />
      </div>

      {blocked ? (
        <p className="border-t border-line bg-surface px-5 py-4 text-center text-sm text-muted">
          {c.blocked?.byMe ? 'You blocked this chat. Unblock to send messages.' : 'You cannot send messages in this chat.'}
        </p>
      ) : (
        <form onSubmit={submit} className="border-t border-line bg-surface p-3 sm:p-4">
          {editing ? (
            <p className="mb-2 flex items-center justify-between text-xs text-muted">Editing a message
              <button type="button" onClick={() => { setEditing(null); setText(''); }} aria-label="Cancel editing"><X className="size-4" /></button></p>
          ) : null}
          <div className="flex items-end gap-2">
            {!editing ? (
              <>
                <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" aria-label="Choose a picture to send" onChange={(e) => sendImage(e.target.files?.[0])} />
                <button type="button" onClick={() => fileInput.current?.click()} disabled={sending} aria-label="Send a picture" title="Send a picture"
                  className="grid size-11 shrink-0 place-items-center rounded-full text-muted transition hover:bg-surface-2 hover:text-ink disabled:opacity-50">
                  {sending ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ImagePlus className="size-5" aria-hidden />}
                </button>
              </>
            ) : null}
            <textarea value={text} onChange={(e) => onType(e.target.value)} rows={1} maxLength={2000} placeholder="Write a message" aria-label="Message"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-bg px-4 py-2.5 text-ink focus:border-accent focus:outline-none" />
            <button type="submit" disabled={!text.trim()} aria-label={editing ? 'Save edit' : 'Send'}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink transition hover:brightness-110 disabled:opacity-50">
              {editing ? <Check className="size-5" /> : <Send className="size-5" />}
            </button>
          </div>
        </form>
      )}

      {group ? <GroupInfo conversation={c} meId={meId} open={info} onClose={() => setInfo(false)} onLeft={() => { setInfo(false); onClosed(); }} /> : null}
      <ReportDialog message={report} conversationId={c._id} onClose={() => setReport(null)} />
    </section>
  );
}

function Bubble({ m, mine, showName, meId, onEdit, onDelete, onReact, onReport }: {
  m: Message; mine: boolean; showName: boolean; meId: string;
  onEdit: () => void; onDelete: () => void; onReact: (e: string | null) => void; onReport: () => void;
}) {
  const [picker, setPicker] = useState(false);
  const mineReaction = m.reactions.find((r) => r.userId === meId)?.emoji;
  const counts = m.reactions.reduce<Record<string, number>>((a, r) => ({ ...a, [r.emoji]: (a[r.emoji] ?? 0) + 1 }), {});

  return (
    <div className={`group flex ${mine ? 'justify-end' : 'justify-start'}`}>
      <div className={`flex max-w-[85%] items-end gap-1 sm:max-w-[70%] ${mine ? 'flex-row-reverse' : ''}`}>
        <div>
          {showName ? <p className="mb-0.5 ml-3 text-xs font-medium text-muted">{m.sender.name}</p> : null}
          <div className={`rounded-2xl ${m.imageUrl && !m.deleted ? 'p-1.5' : 'px-4 py-2.5'} text-[15px] leading-relaxed ${mine ? 'rounded-br-md bg-accent text-accent-ink' : 'rounded-bl-md border border-line bg-surface text-ink'}`}>
            {m.deleted ? <span className="italic opacity-70">This message was deleted</span> : (
              <>
                {m.imageUrl ? (
                  <a href={m.imageUrl} target="_blank" rel="noreferrer" className="mb-1 block">
                    <img src={thumb(m.imageUrl, 480)} alt="Picture sent in the chat" loading="lazy" className="max-h-72 rounded-xl object-cover" />
                  </a>
                ) : null}
                {m.text ? <span className="whitespace-pre-wrap break-words">{m.text}</span> : null}
              </>
            )}
            <span className={`${m.imageUrl && !m.deleted ? 'mx-2 mb-0.5 mt-1 block text-right' : 'ml-3 inline-block'} text-[11px] ${mine ? 'text-accent-ink/70' : 'text-muted'}`}>{clock(m.createdAt)}{m.editedAt && !m.deleted ? ' · edited' : ''}</span>
          </div>
          {Object.keys(counts).length ? (
            <div className={`-mt-2 flex gap-1 ${mine ? 'justify-end' : ''} px-2`}>
              {Object.entries(counts).map(([e, n]) => <span key={e} className="rounded-full border border-line bg-surface px-1.5 text-xs shadow-sm">{e}{n > 1 ? ` ${n}` : ''}</span>)}
            </div>
          ) : null}
        </div>
        {!m.deleted ? (
          <div className="relative flex shrink-0 gap-0.5 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
            <IconBtn label="React" onClick={() => setPicker((p) => !p)}><SmilePlus className="size-4" /></IconBtn>
            {mine ? <><IconBtn label="Edit" onClick={onEdit}><Pencil className="size-4" /></IconBtn><IconBtn label="Delete" onClick={onDelete}><Trash2 className="size-4" /></IconBtn></> : <IconBtn label="Report" onClick={onReport}><Flag className="size-4" /></IconBtn>}
            {picker ? (
              <div className={`absolute bottom-full z-10 mb-1 flex gap-1 rounded-full border border-line bg-surface px-2 py-1 shadow-card ${mine ? 'right-0' : 'left-0'}`}>
                {REACTIONS.map((e) => (
                  <button key={e} onClick={() => { onReact(mineReaction === e ? null : e); setPicker(false); }} aria-label={`React ${e}`} className={`rounded-full px-1 text-lg hover:scale-125 ${mineReaction === e ? 'bg-surface-2' : ''}`}>{e}</button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const IconBtn = ({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} aria-label={label} title={label} className="grid size-7 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-ink">{children}</button>
);

const reasons = [['spam', 'Spam'], ['harassment', 'Harassment'], ['inappropriate', 'Inappropriate content'], ['other', 'Something else']];

function ReportDialog({ message, conversationId, onClose }: { message: Message | null; conversationId: string; onClose: () => void }) {
  const [reason, setReason] = useState('spam');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async () => {
    if (!message) return;
    setBusy(true);
    try {
      await post('/chat/reports', { conversationId, messageId: message._id, reason, details: details || undefined });
      toast.success('Thanks. Our team will take a look.');
      setDetails(''); onClose();
    } catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={Boolean(message)} onClose={onClose} title="Report this message">
      <p className="mt-2 rounded-xl bg-surface-2 p-3 text-sm text-muted">“{message?.text}”</p>
      <fieldset className="mt-4 space-y-2">
        <legend className="mb-1 text-sm font-medium text-ink">What is wrong?</legend>
        {reasons.map(([v, label]) => (
          <label key={v} className="flex cursor-pointer items-center gap-3 text-sm text-ink">
            <input type="radio" name="reason" checked={reason === v} onChange={() => setReason(v)} className="accent-[var(--accent)]" /> {label}
          </label>
        ))}
      </fieldset>
      <textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} maxLength={500} placeholder="Anything else we should know? (optional)" aria-label="Details"
        className="mt-4 w-full rounded-xl border border-line bg-surface p-3 text-sm text-ink focus:border-accent focus:outline-none" />
      <Button className="mt-4 w-full" loading={busy} onClick={send}>Send report</Button>
    </Modal>
  );
}
