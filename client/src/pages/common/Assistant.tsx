import { useCallback, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import { ArrowLeft, Bot, Plus, Send, Sparkles, Star, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { del, get, post, errorInfo } from '@/lib/http';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';

interface Msg { _id: string; role: 'user' | 'model'; text: string; rating?: number; createdAt: string }
interface ChatSummary { _id: string; title: string; messageCount: number; lastMessageAt: string }
interface Chat extends ChatSummary { messages: Msg[] }
interface Reply { chat: ChatSummary; question: Msg; answer: Msg }

const suggestions = [
  'How do I book a session?',
  'How do refunds work if I cancel?',
  'How does the video room work?',
  'How do I become an instructor?',
];

export default function Assistant() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [text, setText] = useState('');
  const [rating, setRating] = useState<Msg | null>(null);
  const [deleting, setDeleting] = useState<ChatSummary | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  const loadList = useCallback(() => get<{ items: ChatSummary[] }>('/ai/chats', { limit: 50 }).then((r) => setChats(r.items)).catch(() => setChats([])), []);
  useEffect(() => { void loadList(); }, [loadList]);

  useEffect(() => {
    setMsgs([]);
    if (!id) return;
    setLoading(true);
    get<{ chat: Chat }>(`/ai/chats/${id}`).then((r) => setMsgs(r.chat.messages)).catch(() => navigate('/assistant', { replace: true })).finally(() => setLoading(false));
  }, [id, navigate]);

  useLayoutEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [msgs, thinking]);

  const ask = async (question: string) => {
    const q = question.trim();
    if (!q || thinking) return;
    setText('');
    setThinking(true);
    const temp: Msg = { _id: `tmp-${Date.now()}`, role: 'user', text: q, createdAt: new Date().toISOString() };
    setMsgs((m) => [...m, temp]);
    try {
      const res = await post<Reply>('/ai/messages', { chatId: id, text: q });
      setMsgs((m) => [...m.filter((x) => x._id !== temp._id), res.data.question, res.data.answer]);
      void loadList();
      if (!id) navigate(`/assistant/${res.data.chat._id}`, { replace: true });
    } catch (e) {
      setMsgs((m) => m.filter((x) => x._id !== temp._id));
      setText(q);
      toast.error(errorInfo(e).message);
    } finally { setThinking(false); }
  };

  const submit = (e: FormEvent) => { e.preventDefault(); void ask(text); };

  const remove = async () => {
    if (!deleting) return;
    try { await del(`/ai/chats/${deleting._id}`); setDeleting(null); void loadList(); if (deleting._id === id) navigate('/assistant'); }
    catch (e) { toast.error(errorInfo(e).message); }
  };

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-7xl overflow-hidden border-line md:my-4 md:h-[calc(100dvh-6rem)] md:rounded-3xl md:border">
      <aside className={`${id ? 'hidden md:flex' : 'flex'} w-full min-w-0 flex-col border-r border-line bg-surface md:w-72 lg:w-80`} aria-label="Your questions">
        <div className="flex items-center justify-between px-5 py-4">
          <h1 className="font-serif text-2xl text-ink">Ask Connect</h1>
          <Button size="sm" onClick={() => navigate('/assistant')}><Plus className="size-4" aria-hidden /> New</Button>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {chats === null ? <Spinner label="Loading" /> : null}
          {chats?.map((c) => (
            <li key={c._id} className="group relative">
              <button onClick={() => navigate(`/assistant/${c._id}`)} aria-current={c._id === id ? 'true' : undefined}
                className={`w-full rounded-2xl p-3 pr-10 text-left transition ${c._id === id ? 'bg-surface-2' : 'hover:bg-surface-2'}`}>
                <span className="block truncate text-sm font-medium text-ink">{c.title}</span>
                <span className="text-xs text-muted">{new Date(c.lastMessageAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
              </button>
              <button onClick={() => setDeleting(c)} aria-label={`Delete ${c.title}`} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-muted opacity-0 hover:text-coral focus:opacity-100 group-hover:opacity-100"><Trash2 className="size-4" /></button>
            </li>
          ))}
          {chats && chats.length === 0 ? <li className="p-4 text-sm text-muted">Your past questions will show up here.</li> : null}
        </ul>
      </aside>

      <main className={`${id ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col bg-bg`}>
        <header className="flex items-center gap-3 border-b border-line bg-surface px-4 py-3 md:hidden">
          <button onClick={() => navigate('/assistant')} aria-label="Back" className="grid size-9 place-items-center rounded-full hover:bg-surface-2"><ArrowLeft className="size-5" /></button>
          <span className="font-semibold text-ink">Ask Connect</span>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          {loading ? <Spinner label="Loading chat" /> : null}
          {!id && msgs.length === 0 ? (
            <div className="mx-auto max-w-xl py-8 text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-surface-2 text-accent"><Sparkles className="size-7" aria-hidden /></span>
              <h2 className="mt-5 font-serif text-3xl text-ink">How can I help?</h2>
              <p className="mt-2 text-muted">Ask anything about using Connect: booking, payments, refunds, the video room, chat or teaching. I only answer questions about Connect.</p>
              <ul className="mt-8 grid gap-3 sm:grid-cols-2">
                {suggestions.map((s) => (
                  <li key={s}><button onClick={() => ask(s)} className="w-full rounded-2xl border border-line bg-surface p-4 text-left text-sm text-ink transition hover:border-accent">{s}</button></li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="mx-auto max-w-3xl space-y-5">
            {msgs.map((m) => m.role === 'user' ? (
              <div key={m._id} className="flex justify-end"><p className="max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-accent px-4 py-2.5 text-accent-ink">{m.text}</p></div>
            ) : (
              <div key={m._id} className="flex gap-3">
                <span className="mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white"><Bot className="size-4" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="prose-sm max-w-none rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3 text-[15px] leading-relaxed text-ink [&_a]:text-accent [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_ol_li]:list-decimal [&_p+p]:mt-3 [&_strong]:font-semibold [&_ul]:mt-2">
                    <ReactMarkdown>{m.text}</ReactMarkdown>
                  </div>
                  <button onClick={() => setRating(m)} className="mt-1.5 inline-flex items-center gap-1.5 text-xs text-muted hover:text-ink">
                    <Star className={`size-3.5 ${m.rating ? 'fill-amber-400 text-amber-400' : ''}`} aria-hidden /> {m.rating ? `You rated this ${m.rating}/5` : 'Rate this answer'}
                  </button>
                </div>
              </div>
            ))}
            {thinking ? (
              <div className="flex gap-3" role="status" aria-label="Thinking">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-white"><Bot className="size-4" aria-hidden /></span>
                <span className="flex items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 py-3">{[0, 150, 300].map((d) => <span key={d} className="size-2 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d}ms` }} />)}</span>
              </div>
            ) : null}
            <div ref={bottom} />
          </div>
        </div>
        <form onSubmit={submit} className="border-t border-line bg-surface p-3 sm:p-4">
          <div className="mx-auto flex max-w-3xl items-end gap-2">
            <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={1000} placeholder="Ask about Connect" aria-label="Your question"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
              className="max-h-32 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-bg px-4 py-2.5 text-ink focus:border-accent focus:outline-none" />
            <button type="submit" disabled={!text.trim() || thinking} aria-label="Send" className="grid size-11 shrink-0 place-items-center rounded-full bg-accent text-accent-ink hover:brightness-110 disabled:opacity-50"><Send className="size-5" /></button>
          </div>
        </form>
      </main>

      <RateDialog chatId={id} message={rating} onClose={() => setRating(null)} onRated={(m, score) => { setMsgs((cur) => cur.map((x) => (x._id === m._id ? { ...x, rating: score } : x))); setRating(null); }} />
      <Modal open={Boolean(deleting)} onClose={() => setDeleting(null)} title="Delete this chat?">
        <p className="mt-2 text-sm text-muted">“{deleting?.title}” will be removed for good.</p>
        <div className="mt-5 flex gap-3"><Button variant="outline" className="flex-1" onClick={() => setDeleting(null)}>Keep</Button><Button variant="danger" className="flex-1" onClick={remove}>Delete</Button></div>
      </Modal>
    </div>
  );
}

function RateDialog({ chatId, message, onClose, onRated }: { chatId?: string; message: Msg | null; onClose: () => void; onRated: (m: Msg, score: number) => void }) {
  const [score, setScore] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setScore(message?.rating ?? 0); setComment(''); }, [message]);
  const send = async () => {
    if (!message || !chatId || !score) return;
    setBusy(true);
    try { await post(`/ai/chats/${chatId}/messages/${message._id}/rating`, { score, comment: comment.trim() || undefined }); toast.success('Thanks for your feedback'); onRated(message, score); }
    catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(false); }
  };
  return (
    <Modal open={Boolean(message)} onClose={onClose} title="How was this answer?">
      <div className="mt-4 flex justify-center gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} role="radio" aria-checked={score === n} aria-label={`${n} star${n === 1 ? '' : 's'}`} onClick={() => setScore(n)} className="p-1">
            <Star className={`size-9 transition ${n <= score ? 'fill-amber-400 text-amber-400' : 'text-line'}`} />
          </button>
        ))}
      </div>
      <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={500} placeholder="Anything we could do better? (optional)" aria-label="Comment"
        className="mt-4 w-full rounded-xl border border-line bg-surface p-3 text-sm text-ink focus:border-accent focus:outline-none" />
      <Button className="mt-4 w-full" disabled={!score} loading={busy} onClick={send}>Send feedback</Button>
    </Modal>
  );
}
